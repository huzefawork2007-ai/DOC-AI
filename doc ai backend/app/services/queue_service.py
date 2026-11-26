from datetime import date, datetime, timezone
import uuid
from typing import List, Optional
from sqlalchemy import select, func, update, and_
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import ConflictException, ResourceNotFoundException, ValidationException
from app.models.queue import QueueEntry
from app.models.appointment import Appointment
from app.models.enums import QueuePriority, QueueStatus, AppointmentStatus
from app.schemas.queue import TokenGenerateRequest, LiveQueueSummary
from app.services.appointment_service import AppointmentService
from app.services.audit_service import AuditService


class QueueService:
    @staticmethod
    async def generate_token(
        db: AsyncSession, data: TokenGenerateRequest, actor_id: uuid.UUID
    ) -> QueueEntry:
        """Generate next sequential token for doctor daily queue using row lock serialization."""
        today = datetime.now(timezone.utc).date()

        # 1. Lock doctor entity to serialize token allocation for doctor's daily queue
        from app.models.clinic import Doctor
        await db.execute(select(Doctor.id).where(Doctor.id == data.doctor_id).with_for_update())

        # 2. Query max token number for doctor queue today
        stmt = (
            select(func.coalesce(func.max(QueueEntry.token_number), 0))
            .where(
                QueueEntry.clinic_id == data.clinic_id,
                QueueEntry.department_id == data.department_id,
                QueueEntry.doctor_id == data.doctor_id,
                QueueEntry.queue_date == today,
            )
        )
        result = await db.execute(stmt)
        next_token = result.scalar_one() + 1

        queue_entry = QueueEntry(
            clinic_id=data.clinic_id,
            department_id=data.department_id,
            doctor_id=data.doctor_id,
            patient_id=data.patient_id,
            appointment_id=data.appointment_id,
            queue_date=today,
            token_number=next_token,
            priority=data.priority,
            status=QueueStatus.WAITING,
            checkin_at=datetime.now(timezone.utc),
        )
        db.add(queue_entry)
        await db.flush()

        # Update appointment status if linked
        if data.appointment_id:
            await AppointmentService.transition_status(db, data.appointment_id, AppointmentStatus.IN_QUEUE, actor_id=actor_id)

        await AuditService.log_event(
            db, action="GENERATE_QUEUE_TOKEN", resource_type="QueueEntry", resource_id=str(queue_entry.id), actor_id=actor_id
        )
        return queue_entry

    @staticmethod
    async def call_next_patient(
        db: AsyncSession, clinic_id: uuid.UUID, department_id: uuid.UUID, doctor_id: uuid.UUID, actor_id: uuid.UUID
    ) -> QueueEntry:
        """Call next waiting patient atomically using FOR UPDATE SKIP LOCKED to prevent multi-caller races."""
        today = datetime.now(timezone.utc).date()

        stmt = (
            select(QueueEntry)
            .where(
                QueueEntry.clinic_id == clinic_id,
                QueueEntry.department_id == department_id,
                QueueEntry.doctor_id == doctor_id,
                QueueEntry.queue_date == today,
                QueueEntry.status.in_([QueueStatus.WAITING, QueueStatus.REINSERTED]),
            )
            .order_by(
                # Priority ranking: EMERGENCY first, then VIP, then NORMAL
                QueueEntry.priority.desc(),
                QueueEntry.token_number.asc(),
            )
            .with_for_update(skip_locked=True)
            .limit(1)
        )
        result = await db.execute(stmt)
        entry = result.scalar_one_or_none()

        if not entry:
            raise ResourceNotFoundException("Waiting queue patient", f"Doctor '{doctor_id}'")

        entry.status = QueueStatus.CALLED
        entry.called_at = datetime.now(timezone.utc)
        await db.flush()

        await AuditService.log_event(
            db, action="CALL_NEXT_QUEUE_PATIENT", resource_type="QueueEntry", resource_id=str(entry.id), actor_id=actor_id
        )
        return entry

    @staticmethod
    async def start_consultation(db: AsyncSession, entry_id: uuid.UUID, actor_id: uuid.UUID) -> QueueEntry:
        """Transition queue entry to IN_CONSULTATION."""
        stmt = select(QueueEntry).where(QueueEntry.id == entry_id).with_for_update()
        result = await db.execute(stmt)
        entry = result.scalar_one_or_none()
        if not entry:
            raise ResourceNotFoundException("QueueEntry", str(entry_id))

        if entry.status not in {QueueStatus.CALLED, QueueStatus.WAITING}:
            raise ValidationException(f"Cannot start consultation for queue token in status '{entry.status.value}'.")

        entry.status = QueueStatus.IN_CONSULTATION
        entry.consultation_start_at = datetime.now(timezone.utc)
        await db.flush()

        if entry.appointment_id:
            await AppointmentService.transition_status(db, entry.appointment_id, AppointmentStatus.IN_CONSULTATION, actor_id=actor_id)

        await AuditService.log_event(
            db, action="START_CONSULTATION", resource_type="QueueEntry", resource_id=str(entry.id), actor_id=actor_id
        )
        return entry

    @staticmethod
    async def complete_consultation(db: AsyncSession, entry_id: uuid.UUID, actor_id: uuid.UUID) -> QueueEntry:
        """Transition queue entry to COMPLETED."""
        stmt = select(QueueEntry).where(QueueEntry.id == entry_id).with_for_update()
        result = await db.execute(stmt)
        entry = result.scalar_one_or_none()
        if not entry:
            raise ResourceNotFoundException("QueueEntry", str(entry_id))

        if entry.status != QueueStatus.IN_CONSULTATION:
            raise ValidationException(f"Cannot complete queue token that is not currently in consultation.")

        entry.status = QueueStatus.COMPLETED
        entry.consultation_end_at = datetime.now(timezone.utc)
        await db.flush()

        if entry.appointment_id:
            await AppointmentService.transition_status(db, entry.appointment_id, AppointmentStatus.COMPLETED, actor_id=actor_id)

        await AuditService.log_event(
            db, action="COMPLETE_CONSULTATION", resource_type="QueueEntry", resource_id=str(entry.id), actor_id=actor_id
        )
        return entry

    @staticmethod
    async def skip_patient(db: AsyncSession, entry_id: uuid.UUID, actor_id: uuid.UUID) -> QueueEntry:
        """Mark patient as SKIPPED."""
        stmt = select(QueueEntry).where(QueueEntry.id == entry_id).with_for_update()
        result = await db.execute(stmt)
        entry = result.scalar_one_or_none()
        if not entry:
            raise ResourceNotFoundException("QueueEntry", str(entry_id))

        entry.status = QueueStatus.SKIPPED
        await db.flush()

        await AuditService.log_event(
            db, action="SKIP_QUEUE_PATIENT", resource_type="QueueEntry", resource_id=str(entry.id), actor_id=actor_id
        )
        return entry

    @staticmethod
    async def reinsert_patient(db: AsyncSession, entry_id: uuid.UUID, actor_id: uuid.UUID) -> QueueEntry:
        """Reinsert skipped or late patient back into WAITING queue state."""
        stmt = select(QueueEntry).where(QueueEntry.id == entry_id).with_for_update()
        result = await db.execute(stmt)
        entry = result.scalar_one_or_none()
        if not entry:
            raise ResourceNotFoundException("QueueEntry", str(entry_id))

        if entry.status not in {QueueStatus.SKIPPED, QueueStatus.NO_SHOW, QueueStatus.LATE}:
            raise ValidationException(f"Cannot reinsert patient in status '{entry.status.value}'.")

        entry.status = QueueStatus.REINSERTED
        await db.flush()

        await AuditService.log_event(
            db, action="REINSERT_QUEUE_PATIENT", resource_type="QueueEntry", resource_id=str(entry.id), actor_id=actor_id
        )
        return entry
