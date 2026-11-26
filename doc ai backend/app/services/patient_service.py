import uuid
from typing import Optional, List
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.exceptions import ResourceNotFoundException, PermissionDeniedException
from app.models.patient import Patient, PatientReportedHistory
from app.schemas.patient import PatientCreate, PatientUpdate, PatientReportedHistoryCreate
from app.services.audit_service import AuditService


class PatientService:
    @staticmethod
    async def get_patient_by_user_id(db: AsyncSession, user_id: uuid.UUID) -> Patient:
        """Fetch patient profile by User ID with preloaded reported history."""
        stmt = (
            select(Patient)
            .where(Patient.user_id == user_id)
            .options(selectinload(Patient.reported_histories))
        )
        result = await db.execute(stmt)
        patient = result.scalar_one_or_none()
        if not patient:
            raise ResourceNotFoundException("Patient profile", str(user_id))
        return patient

    @staticmethod
    async def get_patient_by_id(db: AsyncSession, patient_id: uuid.UUID) -> Patient:
        """Fetch patient profile by Patient ID."""
        stmt = (
            select(Patient)
            .where(Patient.id == patient_id)
            .options(selectinload(Patient.reported_histories))
        )
        result = await db.execute(stmt)
        patient = result.scalar_one_or_none()
        if not patient:
            raise ResourceNotFoundException("Patient", str(patient_id))
        return patient

    @staticmethod
    async def update_patient_profile(
        db: AsyncSession, patient_id: uuid.UUID, data: PatientUpdate, actor_id: uuid.UUID
    ) -> Patient:
        """Update demographics and emergency contact information (ordinary patient profile update)."""
        patient = await PatientService.get_patient_by_id(db, patient_id)

        if data.full_name is not None:
            patient.full_name = data.full_name
        if data.phone is not None:
            patient.phone = data.phone
        if data.blood_group is not None:
            patient.blood_group = data.blood_group
        if data.emergency_contact_name is not None:
            patient.emergency_contact_name = data.emergency_contact_name
        if data.emergency_contact_phone is not None:
            patient.emergency_contact_phone = data.emergency_contact_phone

        await db.flush()
        await AuditService.log_event(
            db, action="UPDATE_PATIENT_PROFILE", resource_type="Patient", resource_id=str(patient.id), actor_id=actor_id
        )
        return patient

    @staticmethod
    async def add_patient_reported_history(
        db: AsyncSession, patient_id: uuid.UUID, data: PatientReportedHistoryCreate, actor_id: uuid.UUID
    ) -> PatientReportedHistory:
        """Add patient self-reported medical history (unverified by default)."""
        patient = await PatientService.get_patient_by_id(db, patient_id)

        history = PatientReportedHistory(
            patient_id=patient.id,
            reported_condition=data.reported_condition,
            reported_allergies=data.reported_allergies,
            reported_medications=data.reported_medications,
            is_verified=False,
            verified_by_doctor_id=None,
        )
        db.add(history)
        await db.flush()

        await AuditService.log_event(
            db, action="ADD_PATIENT_REPORTED_HISTORY", resource_type="PatientReportedHistory", resource_id=str(history.id), actor_id=actor_id
        )
        return history
