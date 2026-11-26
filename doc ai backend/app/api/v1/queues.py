from datetime import date, datetime, timezone
import uuid
from typing import List, Optional
from fastapi import APIRouter, Depends, status
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.dependencies import get_token_payload, require_roles
from app.core.security import hash_password
from app.models.queue import QueueEntry
from app.models.appointment import Appointment
from app.models.clinic import Doctor, Clinic, Department
from app.models.patient import Patient
from app.models.user import User
from app.models.enums import QueueStatus, AppointmentStatus, UserRole
from app.schemas.queue import (
    TokenGenerateRequest,
    WalkInTokenGenerateRequest,
    QueueCallNextRequest,
    QueueEntryResponse,
    LiveQueueSummary,
    PatientActiveTokenResponse,
)
from app.services.queue_service import QueueService
from app.services.patient_service import PatientService
from app.services.realtime_service import queue_ws_manager

router = APIRouter(prefix="/queues", tags=["Live Queue Engine"])


@router.post("/tokens", response_model=QueueEntryResponse, status_code=status.HTTP_201_CREATED)
async def generate_queue_token(
    data: TokenGenerateRequest,
    payload: dict = Depends(require_roles(["STAFF", "DOCTOR", "ADMIN", "PATIENT"])),
    db: AsyncSession = Depends(get_db),
):
    """Check in patient and generate sequential daily token using atomic concurrency counter."""
    user_id = uuid.UUID(payload["sub"])
    role = payload.get("role")

    if role == "PATIENT":
        from app.core.exceptions import PermissionDeniedException
        caller_patient = await PatientService.get_patient_by_user_id(db, user_id)
        if data.patient_id and data.patient_id != caller_patient.id:
            raise PermissionDeniedException("Patients cannot generate queue tokens for other patients.")
        data.patient_id = caller_patient.id

    entry = await QueueService.generate_token(db, data, actor_id=user_id)

    # Broadcast event across doctor/clinic and patient channels
    event_data = {
        "event": "TOKEN_GENERATED",
        "data": {
            "token_number": entry.token_number,
            "status": entry.status.value,
            "priority": entry.priority.value,
            "patient_id": str(entry.patient_id),
            "doctor_id": str(entry.doctor_id),
            "clinic_id": str(entry.clinic_id),
            "appointment_id": str(entry.appointment_id) if entry.appointment_id else None,
            "timestamp": datetime.now(timezone.utc).isoformat(),
        },
    }

    await queue_ws_manager.broadcast_to_channels(
        [
            f"{entry.clinic_id}:{entry.doctor_id}",
            f"clinic:{entry.clinic_id}",
            f"patient:{entry.patient_id}",
        ],
        event_data,
    )

    return entry


@router.post("/walk-in", response_model=QueueEntryResponse, status_code=status.HTTP_201_CREATED)
async def register_walk_in(
    data: WalkInTokenGenerateRequest,
    payload: dict = Depends(require_roles(["STAFF", "DOCTOR", "ADMIN"])),
    db: AsyncSession = Depends(get_db),
):
    """Staff triage workflow: finds existing patient by phone or provisions patient profile, then generates queue token."""
    user_id = uuid.UUID(payload["sub"])

    # 1. Match patient by phone number
    phone_clean = data.patient_phone.strip()
    stmt = select(Patient).where(Patient.phone == phone_clean)
    res = await db.execute(stmt)
    patient = res.scalars().first()

    if not patient:
        # Create an account-linked patient profile
        synth_email = f"walkin.{uuid.uuid4().hex[:8]}@carepoint.local"
        new_user = User(
            email=synth_email,
            password_hash=hash_password(uuid.uuid4().hex),
            role=UserRole.PATIENT,
            is_active=True,
        )
        db.add(new_user)
        await db.flush()

        patient = Patient(
            user_id=new_user.id,
            full_name=data.patient_full_name.strip(),
            dob=datetime.now(timezone.utc).date(),
            gender="UNSPECIFIED",
            phone=phone_clean,
        )
        db.add(patient)
        await db.flush()

    # 2. Generate queue token
    token_req = TokenGenerateRequest(
        clinic_id=data.clinic_id,
        department_id=data.department_id,
        doctor_id=data.doctor_id,
        patient_id=patient.id,
        priority=data.priority,
    )
    entry = await QueueService.generate_token(db, token_req, actor_id=user_id)

    # 3. Broadcast real-time events
    event_data = {
        "event": "TOKEN_GENERATED",
        "data": {
            "token_number": entry.token_number,
            "status": entry.status.value,
            "priority": entry.priority.value,
            "patient_id": str(entry.patient_id),
            "doctor_id": str(entry.doctor_id),
            "clinic_id": str(entry.clinic_id),
            "timestamp": datetime.now(timezone.utc).isoformat(),
        },
    }

    await queue_ws_manager.broadcast_to_channels(
        [
            f"{entry.clinic_id}:{entry.doctor_id}",
            f"clinic:{entry.clinic_id}",
            f"patient:{entry.patient_id}",
        ],
        event_data,
    )

    return entry



@router.post("/call-next", response_model=QueueEntryResponse)
async def call_next_patient(
    data: QueueCallNextRequest,
    payload: dict = Depends(require_roles(["DOCTOR", "STAFF"])),
    db: AsyncSession = Depends(get_db),
):
    """Call next waiting patient atomically using FOR UPDATE SKIP LOCKED to prevent multi-caller races."""
    user_id = uuid.UUID(payload["sub"])
    entry = await QueueService.call_next_patient(
        db, clinic_id=data.clinic_id, department_id=data.department_id, doctor_id=data.doctor_id, actor_id=user_id
    )

    event_data = {
        "event": "TOKEN_CALLED",
        "data": {
            "token_number": entry.token_number,
            "status": entry.status.value,
            "patient_id": str(entry.patient_id),
            "doctor_id": str(entry.doctor_id),
            "clinic_id": str(entry.clinic_id),
            "timestamp": datetime.now(timezone.utc).isoformat(),
        },
    }

    await queue_ws_manager.broadcast_to_channels(
        [
            f"{entry.clinic_id}:{entry.doctor_id}",
            f"clinic:{entry.clinic_id}",
            f"patient:{entry.patient_id}",
        ],
        event_data,
    )

    return entry


@router.post("/{entry_id}/start-consultation", response_model=QueueEntryResponse)
async def start_consultation(
    entry_id: uuid.UUID,
    payload: dict = Depends(require_roles(["DOCTOR", "STAFF"])),
    db: AsyncSession = Depends(get_db),
):
    """Transition queue entry to IN_CONSULTATION."""
    user_id = uuid.UUID(payload["sub"])
    entry = await QueueService.start_consultation(db, entry_id=entry_id, actor_id=user_id)

    event_data = {
        "event": "CONSULTATION_STARTED",
        "data": {
            "token_number": entry.token_number,
            "status": entry.status.value,
            "patient_id": str(entry.patient_id),
            "doctor_id": str(entry.doctor_id),
            "clinic_id": str(entry.clinic_id),
            "timestamp": datetime.now(timezone.utc).isoformat(),
        },
    }

    await queue_ws_manager.broadcast_to_channels(
        [
            f"{entry.clinic_id}:{entry.doctor_id}",
            f"clinic:{entry.clinic_id}",
            f"patient:{entry.patient_id}",
        ],
        event_data,
    )

    return entry


@router.post("/{entry_id}/complete", response_model=QueueEntryResponse)
async def complete_consultation(
    entry_id: uuid.UUID,
    payload: dict = Depends(require_roles(["DOCTOR", "STAFF"])),
    db: AsyncSession = Depends(get_db),
):
    """Transition queue entry to COMPLETED."""
    user_id = uuid.UUID(payload["sub"])
    entry = await QueueService.complete_consultation(db, entry_id=entry_id, actor_id=user_id)

    event_data = {
        "event": "CONSULTATION_COMPLETED",
        "data": {
            "token_number": entry.token_number,
            "status": entry.status.value,
            "patient_id": str(entry.patient_id),
            "doctor_id": str(entry.doctor_id),
            "clinic_id": str(entry.clinic_id),
            "timestamp": datetime.now(timezone.utc).isoformat(),
        },
    }

    await queue_ws_manager.broadcast_to_channels(
        [
            f"{entry.clinic_id}:{entry.doctor_id}",
            f"clinic:{entry.clinic_id}",
            f"patient:{entry.patient_id}",
        ],
        event_data,
    )

    return entry


@router.post("/{entry_id}/skip", response_model=QueueEntryResponse)
async def skip_patient(
    entry_id: uuid.UUID,
    payload: dict = Depends(require_roles(["DOCTOR", "STAFF"])),
    db: AsyncSession = Depends(get_db),
):
    """Mark queue patient as SKIPPED."""
    user_id = uuid.UUID(payload["sub"])
    entry = await QueueService.skip_patient(db, entry_id=entry_id, actor_id=user_id)

    event_data = {
        "event": "PATIENT_SKIPPED",
        "data": {
            "token_number": entry.token_number,
            "status": entry.status.value,
            "patient_id": str(entry.patient_id),
            "doctor_id": str(entry.doctor_id),
            "clinic_id": str(entry.clinic_id),
            "timestamp": datetime.now(timezone.utc).isoformat(),
        },
    }

    await queue_ws_manager.broadcast_to_channels(
        [
            f"{entry.clinic_id}:{entry.doctor_id}",
            f"clinic:{entry.clinic_id}",
            f"patient:{entry.patient_id}",
        ],
        event_data,
    )

    return entry


@router.post("/{entry_id}/reinsert", response_model=QueueEntryResponse)
async def reinsert_patient(
    entry_id: uuid.UUID,
    payload: dict = Depends(require_roles(["DOCTOR", "STAFF"])),
    db: AsyncSession = Depends(get_db),
):
    """Reinsert skipped or late patient back into WAITING queue state."""
    user_id = uuid.UUID(payload["sub"])
    entry = await QueueService.reinsert_patient(db, entry_id=entry_id, actor_id=user_id)

    event_data = {
        "event": "PATIENT_REINSERTED",
        "data": {
            "token_number": entry.token_number,
            "status": entry.status.value,
            "patient_id": str(entry.patient_id),
            "doctor_id": str(entry.doctor_id),
            "clinic_id": str(entry.clinic_id),
            "timestamp": datetime.now(timezone.utc).isoformat(),
        },
    }

    await queue_ws_manager.broadcast_to_channels(
        [
            f"{entry.clinic_id}:{entry.doctor_id}",
            f"clinic:{entry.clinic_id}",
            f"patient:{entry.patient_id}",
        ],
        event_data,
    )

    return entry


@router.get("/my-active-token", response_model=Optional[PatientActiveTokenResponse])
async def get_my_active_token(
    payload: dict = Depends(require_roles(["PATIENT"])),
    db: AsyncSession = Depends(get_db),
):
    """Fetch active queue token and status for the authenticated patient without exposing other patients."""
    user_id = uuid.UUID(payload["sub"])
    patient = await PatientService.get_patient_by_user_id(db, user_id)
    today = datetime.now(timezone.utc).date()

    # 1. Look for latest active appointment for this patient
    apt_stmt = (
        select(Appointment)
        .where(
            Appointment.patient_id == patient.id,
            Appointment.status.in_([
                AppointmentStatus.CONFIRMED,
                AppointmentStatus.REQUESTED,
                AppointmentStatus.CHECKED_IN,
                AppointmentStatus.IN_QUEUE,
                AppointmentStatus.IN_CONSULTATION,
            ]),
        )
        .order_by(Appointment.scheduled_start.desc())
    )
    apt_res = await db.execute(apt_stmt)
    active_apt = apt_res.scalars().first()

    entry = None
    if active_apt:
        entry_stmt = select(QueueEntry).where(
            QueueEntry.appointment_id == active_apt.id,
            QueueEntry.status.in_([QueueStatus.WAITING, QueueStatus.CALLED, QueueStatus.IN_CONSULTATION, QueueStatus.REINSERTED]),
        )
        entry_res = await db.execute(entry_stmt)
        entry = entry_res.scalars().first()
    else:
        # Check for unlinked walk-in queue token today
        stmt = (
            select(QueueEntry)
            .where(
                QueueEntry.patient_id == patient.id,
                QueueEntry.queue_date == today,
                QueueEntry.status.in_([QueueStatus.WAITING, QueueStatus.CALLED, QueueStatus.IN_CONSULTATION, QueueStatus.REINSERTED]),
            )
            .order_by(QueueEntry.checkin_at.desc())
        )
        result = await db.execute(stmt)
        entry = result.scalars().first()

    # If neither active appointment nor entry exists, return None
    if not active_apt and not entry:
        return None

    # If appointment exists but not yet checked in (no QueueEntry yet)
    if active_apt and not entry:
        doc = await db.get(Doctor, active_apt.doctor_id)
        clinic = await db.get(Clinic, active_apt.clinic_id)
        dept = await db.get(Department, active_apt.department_id)

        return PatientActiveTokenResponse(
            appointment_id=active_apt.id,
            appointment_status=active_apt.status.value,
            doctor_id=active_apt.doctor_id,
            doctor_name=doc.full_name if doc else "Doctor",
            clinic_id=active_apt.clinic_id,
            clinic_name=clinic.name if clinic else "CarePoint Clinic",
            department_id=active_apt.department_id,
            department_name=dept.name if dept else "General Medicine",
            specialization=doc.specialization if doc else "General Medicine",
            scheduled_start=active_apt.scheduled_start,
            token_number=None,
            queue_status=None,
            priority=None,
            checkin_at=None,
            called_at=None,
            consultation_start_at=None,
            consultation_end_at=None,
            patients_ahead=0,
        )

    # Active QueueEntry exists (checked-in patient)
    doc = await db.get(Doctor, entry.doctor_id)
    clinic = await db.get(Clinic, entry.clinic_id)
    dept = await db.get(Department, entry.department_id)

    ahead_stmt = select(func.count(QueueEntry.id)).where(
        QueueEntry.clinic_id == entry.clinic_id,
        QueueEntry.doctor_id == entry.doctor_id,
        QueueEntry.queue_date == entry.queue_date,
        QueueEntry.status.in_([QueueStatus.WAITING, QueueStatus.REINSERTED]),
        QueueEntry.token_number < entry.token_number,
    )
    ahead_res = await db.execute(ahead_stmt)
    patients_ahead = ahead_res.scalar_one() or 0

    return PatientActiveTokenResponse(
        appointment_id=entry.appointment_id,
        appointment_status="IN_QUEUE" if entry.status == QueueStatus.WAITING else entry.status.value,
        doctor_id=entry.doctor_id,
        doctor_name=doc.full_name if doc else "Doctor",
        clinic_id=entry.clinic_id,
        clinic_name=clinic.name if clinic else "CarePoint Clinic",
        department_id=entry.department_id,
        department_name=dept.name if dept else "General Medicine",
        specialization=doc.specialization if doc else "General Medicine",
        scheduled_start=entry.checkin_at,
        token_number=entry.token_number,
        queue_status=entry.status.value,
        priority=entry.priority.value,
        checkin_at=entry.checkin_at,
        called_at=entry.called_at,
        consultation_start_at=entry.consultation_start_at,
        consultation_end_at=entry.consultation_end_at,
        patients_ahead=patients_ahead,
    )


@router.get("/live/{clinic_id}/{doctor_id}", response_model=LiveQueueSummary)
async def get_live_queue(
    clinic_id: uuid.UUID,
    doctor_id: uuid.UUID,
    payload: dict = Depends(require_roles(["STAFF", "DOCTOR", "ADMIN"])),
    db: AsyncSession = Depends(get_db),
):
    """Get live operational queue state summary for clinical staff & doctors today."""
    today = datetime.now(timezone.utc).date()

    stmt = select(QueueEntry).where(
        QueueEntry.clinic_id == clinic_id,
        QueueEntry.doctor_id == doctor_id,
        QueueEntry.queue_date == today,
    ).order_by(QueueEntry.token_number.asc())

    result = await db.execute(stmt)
    entries = list(result.scalars().all())

    waiting_count = sum(1 for e in entries if e.status in {QueueStatus.WAITING, QueueStatus.REINSERTED})
    called = next((e for e in entries if e.status == QueueStatus.CALLED), None)
    in_consultation = next((e for e in entries if e.status == QueueStatus.IN_CONSULTATION), None)

    return LiveQueueSummary(
        clinic_id=clinic_id,
        doctor_id=doctor_id,
        queue_date=today,
        total_waiting=waiting_count,
        currently_called=called,
        currently_in_consultation=in_consultation,
        average_wait_minutes=15.0 * waiting_count,
        entries=entries,
    )


@router.get("/clinic/{clinic_id}", response_model=List[QueueEntryResponse])
async def get_clinic_queue(
    clinic_id: uuid.UUID,
    doctor_id: Optional[uuid.UUID] = None,
    status: Optional[QueueStatus] = None,
    payload: dict = Depends(require_roles(["STAFF", "DOCTOR", "ADMIN"])),
    db: AsyncSession = Depends(get_db),
):
    """Get active clinic queue entries today for staff operations with optional doctor filter."""
    today = datetime.now(timezone.utc).date()
    stmt = select(QueueEntry).where(
        QueueEntry.clinic_id == clinic_id,
        QueueEntry.queue_date == today,
    )
    if doctor_id:
        stmt = stmt.where(QueueEntry.doctor_id == doctor_id)
    if status:
        stmt = stmt.where(QueueEntry.status == status)

    stmt = stmt.order_by(QueueEntry.token_number.asc())
    result = await db.execute(stmt)
    return list(result.scalars().all())

