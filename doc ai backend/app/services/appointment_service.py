from datetime import datetime, timezone
import uuid
from typing import List, Optional
from sqlalchemy import select, and_
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import ConflictException, ResourceNotFoundException, ValidationException
from app.models.appointment import Appointment
from app.models.enums import AppointmentStatus
from app.schemas.appointment import AppointmentBookRequest, AppointmentRescheduleRequest, AppointmentCancelRequest
from app.services.audit_service import AuditService

# Valid state transitions lookup table
ALLOWED_TRANSITIONS = {
    AppointmentStatus.REQUESTED: {AppointmentStatus.CONFIRMED, AppointmentStatus.CANCELLED},
    AppointmentStatus.CONFIRMED: {AppointmentStatus.CHECKED_IN, AppointmentStatus.IN_QUEUE, AppointmentStatus.IN_CONSULTATION, AppointmentStatus.RESCHEDULED, AppointmentStatus.CANCELLED, AppointmentStatus.NO_SHOW},
    AppointmentStatus.RESCHEDULED: {AppointmentStatus.CONFIRMED, AppointmentStatus.CANCELLED},
    AppointmentStatus.CHECKED_IN: {AppointmentStatus.IN_QUEUE, AppointmentStatus.IN_CONSULTATION, AppointmentStatus.CANCELLED},
    AppointmentStatus.IN_QUEUE: {AppointmentStatus.IN_CONSULTATION, AppointmentStatus.NO_SHOW, AppointmentStatus.CANCELLED},
    AppointmentStatus.IN_CONSULTATION: {AppointmentStatus.COMPLETED, AppointmentStatus.CANCELLED},
    AppointmentStatus.COMPLETED: set(),  # Terminal state
    AppointmentStatus.CANCELLED: set(),  # Terminal state
    AppointmentStatus.NO_SHOW: {AppointmentStatus.CHECKED_IN, AppointmentStatus.IN_QUEUE},  # Reinsertion allowed
}


class AppointmentService:
    @staticmethod
    async def book_appointment(
        db: AsyncSession, patient_id: uuid.UUID, data: AppointmentBookRequest, actor_id: uuid.UUID
    ) -> Appointment:
        """Book a doctor appointment with double-booking slot reservation check."""
        if data.scheduled_end <= data.scheduled_start:
            raise ValidationException("Scheduled end time must be after scheduled start time.")

        # Check double-booking constraint for doctor at scheduled start
        stmt = select(Appointment).where(
            Appointment.doctor_id == data.doctor_id,
            Appointment.scheduled_start == data.scheduled_start,
            Appointment.status.not_in([AppointmentStatus.CANCELLED, AppointmentStatus.RESCHEDULED]),
        )
        result = await db.execute(stmt)
        if result.scalar_one_or_none():
            raise ConflictException(
                "The requested doctor appointment slot is no longer available.", code="SLOT_DOUBLE_BOOKED"
            )

        appointment = Appointment(
            patient_id=patient_id,
            doctor_id=data.doctor_id,
            clinic_id=data.clinic_id,
            department_id=data.department_id,
            scheduled_start=data.scheduled_start,
            scheduled_end=data.scheduled_end,
            status=AppointmentStatus.CONFIRMED,
            reason=data.reason,
            booking_source="PATIENT_WEB",
        )
        db.add(appointment)
        await db.flush()

        await AuditService.log_event(
            db, action="BOOK_APPOINTMENT", resource_type="Appointment", resource_id=str(appointment.id), actor_id=actor_id
        )
        return appointment

    @staticmethod
    async def get_appointment_by_id(db: AsyncSession, appointment_id: uuid.UUID) -> Appointment:
        """Fetch appointment by ID."""
        stmt = select(Appointment).where(Appointment.id == appointment_id)
        result = await db.execute(stmt)
        appointment = result.scalar_one_or_none()
        if not appointment:
            raise ResourceNotFoundException("Appointment", str(appointment_id))
        return appointment

    @staticmethod
    async def transition_status(
        db: AsyncSession, appointment_id: uuid.UUID, target_status: AppointmentStatus, actor_id: uuid.UUID
    ) -> Appointment:
        """Validate and execute legal state transition for an appointment."""
        appointment = await AppointmentService.get_appointment_by_id(db, appointment_id)

        if target_status not in ALLOWED_TRANSITIONS.get(appointment.status, set()):
            raise ValidationException(
                f"Cannot transition appointment status from '{appointment.status.value}' to '{target_status.value}'.",
                code="INVALID_STATUS_TRANSITION",
            )

        appointment.status = target_status
        await db.flush()

        await AuditService.log_event(
            db,
            action=f"APPOINTMENT_STATUS_{target_status.value}",
            resource_type="Appointment",
            resource_id=str(appointment.id),
            actor_id=actor_id,
        )
        return appointment

    @staticmethod
    async def cancel_appointment(
        db: AsyncSession, appointment_id: uuid.UUID, data: AppointmentCancelRequest, actor_id: uuid.UUID
    ) -> Appointment:
        """Cancel appointment with reason."""
        appointment = await AppointmentService.get_appointment_by_id(db, appointment_id)
        if appointment.status in {AppointmentStatus.COMPLETED, AppointmentStatus.CANCELLED}:
            raise ValidationException(f"Cannot cancel appointment in terminal status '{appointment.status.value}'.")

        appointment.status = AppointmentStatus.CANCELLED
        appointment.cancellation_reason = data.cancellation_reason
        await db.flush()

        await AuditService.log_event(
            db, action="CANCEL_APPOINTMENT", resource_type="Appointment", resource_id=str(appointment.id), actor_id=actor_id
        )
        return appointment
