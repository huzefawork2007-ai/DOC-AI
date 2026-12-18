from datetime import datetime, timezone, date, timedelta
import uuid
from typing import List, Optional
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.dependencies import get_token_payload, require_roles
from app.core.exceptions import ConflictException, ResourceNotFoundException, ValidationException
from app.models.appointment import Appointment
from app.models.queue import QueueEntry
from app.models.enums import AppointmentStatus, QueuePriority, QueueStatus
from app.models.clinic import Doctor
from app.schemas.appointment import (
    AppointmentBookRequest,
    AppointmentResponse,
    AppointmentCancelRequest,
    AppointmentRescheduleRequest,
)
from app.schemas.queue import QueueEntryResponse, TokenGenerateRequest
from app.services.appointment_service import AppointmentService
from app.services.patient_service import PatientService
from app.services.queue_service import QueueService
from app.services.realtime_service import queue_ws_manager

router = APIRouter(prefix="/appointments", tags=["Appointments"])


@router.post("/book", response_model=AppointmentResponse, status_code=status.HTTP_201_CREATED)
async def book_appointment(
    data: AppointmentBookRequest,
    payload: dict = Depends(get_token_payload),
    db: AsyncSession = Depends(get_db),
):
    """Book a new appointment slot with atomic double-booking slot reservation check."""
    user_id = uuid.UUID(payload["sub"])
    role = payload.get("role")

    # If caller is PATIENT, resolve patient_id from user_id
    if role == "PATIENT":
        patient = await PatientService.get_patient_by_user_id(db, user_id)
        patient_id = patient.id
    else:
        # Staff/Doctor booking on behalf of patient
        patient_id = user_id

    appointment = await AppointmentService.book_appointment(db, patient_id=patient_id, data=data, actor_id=user_id)

    # Generate queue token immediately upon booking
    token_req = TokenGenerateRequest(
        clinic_id=appointment.clinic_id,
        department_id=appointment.department_id,
        doctor_id=appointment.doctor_id,
        patient_id=appointment.patient_id,
        appointment_id=appointment.id,
        priority=QueuePriority.NORMAL,
    )
    entry = await QueueService.generate_token(db, token_req, actor_id=user_id)

    # Broadcast APPOINTMENT_BOOKED and TOKEN_GENERATED events across clinic, doctor, and patient channels
    event_data = {
        "appointment_id": str(appointment.id),
        "token_number": entry.token_number,
        "patient_id": str(appointment.patient_id),
        "doctor_id": str(appointment.doctor_id),
        "clinic_id": str(appointment.clinic_id),
        "scheduled_start": appointment.scheduled_start.isoformat(),
        "status": appointment.status.value,
        "queue_status": entry.status.value,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }

    await queue_ws_manager.broadcast_to_channels(
        [
            f"clinic:{appointment.clinic_id}",
            f"{appointment.clinic_id}:{appointment.doctor_id}",
            f"patient:{appointment.patient_id}",
        ],
        {
            "event": "APPOINTMENT_BOOKED",
            "data": event_data,
        },
    )
    await queue_ws_manager.broadcast_to_channels(
        [
            f"clinic:{appointment.clinic_id}",
            f"{appointment.clinic_id}:{appointment.doctor_id}",
            f"patient:{appointment.patient_id}",
        ],
        {
            "event": "TOKEN_GENERATED",
            "data": event_data,
        },
    )

    return appointment


@router.post("/{id}/check-in", response_model=QueueEntryResponse, status_code=status.HTTP_200_OK)
async def check_in_appointment(
    id: uuid.UUID,
    priority: QueuePriority = QueuePriority.NORMAL,
    payload: dict = Depends(require_roles(["STAFF", "DOCTOR", "ADMIN"])),
    db: AsyncSession = Depends(get_db),
):
    """Staff reception check-in workflow: verifies arrival, transitions appointment state to CHECKED_IN, broadcasts events."""
    user_id = uuid.UUID(payload["sub"])

    # 1. Fetch and validate appointment
    appointment = await db.get(Appointment, id)
    if not appointment:
        raise ResourceNotFoundException("Appointment", str(id))

    if appointment.status in {AppointmentStatus.COMPLETED, AppointmentStatus.CANCELLED}:
        raise ValidationException(f"Cannot check in appointment in '{appointment.status.value}' status.", code="INVALID_APPOINTMENT_STATUS")

    # 2. Transition appointment status
    appointment.status = AppointmentStatus.CHECKED_IN
    db.add(appointment)

    # 3. Locate existing QueueEntry or create if not present
    existing_entry_stmt = select(QueueEntry).where(QueueEntry.appointment_id == id)
    existing_entry_res = await db.execute(existing_entry_stmt)
    entry = existing_entry_res.scalar_one_or_none()

    if not entry:
        token_req = TokenGenerateRequest(
            clinic_id=appointment.clinic_id,
            department_id=appointment.department_id,
            doctor_id=appointment.doctor_id,
            patient_id=appointment.patient_id,
            appointment_id=appointment.id,
            priority=priority,
        )
        entry = await QueueService.generate_token(db, token_req, actor_id=user_id)
    else:
        entry.priority = priority
        if entry.status == QueueStatus.WAITING:
            entry.checkin_at = datetime.now(timezone.utc)
        db.add(entry)
        await db.flush()

    # 4. Broadcast real-time events to Staff, Doctor, and Patient
    event_payload = {
        "event": "APPOINTMENT_CHECKED_IN",
        "data": {
            "appointment_id": str(appointment.id),
            "token_number": entry.token_number,
            "patient_id": str(entry.patient_id),
            "doctor_id": str(entry.doctor_id),
            "clinic_id": str(entry.clinic_id),
            "status": "CHECKED_IN",
            "queue_status": entry.status.value,
            "priority": entry.priority.value,
            "timestamp": datetime.now(timezone.utc).isoformat(),
        },
    }

    await queue_ws_manager.broadcast_to_channels(
        [
            f"clinic:{entry.clinic_id}",
            f"{entry.clinic_id}:{entry.doctor_id}",
            f"patient:{entry.patient_id}",
        ],
        event_payload,
    )

    return entry


@router.get("/my", response_model=List[AppointmentResponse])
async def get_my_appointments(
    doctor_id: Optional[uuid.UUID] = None,
    clinic_id: Optional[uuid.UUID] = None,
    status_filter: Optional[str] = Query(None, alias="status"),
    date_filter: Optional[str] = Query(None, alias="date"),
    tz_offset: int = Query(0, description="Client timezone offset in minutes (JS Date.getTimezoneOffset)"),
    payload: dict = Depends(get_token_payload),
    db: AsyncSession = Depends(get_db),
):
    """List appointments for currently authenticated user or clinic staff query."""
    user_id = uuid.UUID(payload["sub"])
    role = payload.get("role")

    if role == "PATIENT":
        patient = await PatientService.get_patient_by_user_id(db, user_id)
        stmt = select(Appointment).where(Appointment.patient_id == patient.id)
    elif role == "DOCTOR":
        doctor_stmt = select(Doctor).where(Doctor.user_id == user_id)
        doc_res = await db.execute(doctor_stmt)
        doctor = doc_res.scalar_one_or_none()
        if doctor:
            stmt = select(Appointment).where(Appointment.doctor_id == doctor.id)
        else:
            stmt = select(Appointment)
    else:
        # STAFF / ADMIN
        stmt = select(Appointment)
        if doctor_id:
            stmt = stmt.where(Appointment.doctor_id == doctor_id)
        if clinic_id:
            stmt = stmt.where(Appointment.clinic_id == clinic_id)

    if date_filter and date_filter.strip():
        try:
            parsed_date = date.fromisoformat(date_filter.strip())
            start_utc = datetime(
                parsed_date.year, parsed_date.month, parsed_date.day, tzinfo=timezone.utc
            ) + timedelta(minutes=tz_offset)
            end_utc = start_utc + timedelta(days=1)
            stmt = stmt.where(
                Appointment.scheduled_start >= start_utc,
                Appointment.scheduled_start < end_utc,
            )
        except ValueError:
            raise ValidationException(
                "Invalid date format. Expected YYYY-MM-DD.",
                code="INVALID_DATE_FILTER",
            )

    if status_filter and status_filter != "ALL":
        try:
            enum_status = AppointmentStatus(status_filter)
            stmt = stmt.where(Appointment.status == enum_status)
        except ValueError:
            pass

    stmt = stmt.order_by(Appointment.scheduled_start.asc() if date_filter else Appointment.scheduled_start.desc()).limit(200)
    result = await db.execute(stmt)
    return list(result.scalars().all())


@router.post("/{id}/cancel", response_model=AppointmentResponse)
async def cancel_appointment(
    id: uuid.UUID,
    data: AppointmentCancelRequest,
    payload: dict = Depends(get_token_payload),
    db: AsyncSession = Depends(get_db),
):
    """Cancel appointment with reason."""
    user_id = uuid.UUID(payload["sub"])
    appointment = await AppointmentService.cancel_appointment(db, appointment_id=id, data=data, actor_id=user_id)

    await queue_ws_manager.broadcast_to_channels(
        [
            f"clinic:{appointment.clinic_id}",
            f"{appointment.clinic_id}:{appointment.doctor_id}",
            f"patient:{appointment.patient_id}",
        ],
        {
            "event": "APPOINTMENT_CANCELLED",
            "data": {
                "appointment_id": str(appointment.id),
                "patient_id": str(appointment.patient_id),
                "status": appointment.status.value,
                "timestamp": datetime.now(timezone.utc).isoformat(),
            },
        },
    )

    return appointment
