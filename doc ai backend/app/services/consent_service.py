from datetime import datetime, timedelta, timezone
import uuid
from typing import Optional, List
from sqlalchemy import select, and_
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import ResourceNotFoundException, ValidationException
from app.models.consent import ConsentRecord
from app.models.enums import ConsentStatus, ConsentScope
from app.schemas.consent import ConsentRequestCreate, ConsentGrantRequest
from app.services.audit_service import AuditService


class ConsentService:
    @staticmethod
    async def request_consent(
        db: AsyncSession, data: ConsentRequestCreate, requester_user_id: uuid.UUID
    ) -> ConsentRecord:
        """Create a pending patient data access consent request."""
        record = ConsentRecord(
            patient_id=data.patient_id,
            requester_user_id=requester_user_id,
            data_scope=data.data_scope,
            status=ConsentStatus.PENDING,
        )
        db.add(record)
        await db.flush()

        await AuditService.log_event(
            db, action="REQUEST_PATIENT_CONSENT", resource_type="ConsentRecord", resource_id=str(record.id), actor_id=requester_user_id
        )
        return record

    @staticmethod
    async def grant_consent(
        db: AsyncSession, consent_id: uuid.UUID, data: ConsentGrantRequest, patient_user_id: uuid.UUID
    ) -> ConsentRecord:
        """Grant a pending consent request with specific duration."""
        stmt = select(ConsentRecord).where(ConsentRecord.id == consent_id)
        result = await db.execute(stmt)
        record = result.scalar_one_or_none()
        if not record:
            raise ResourceNotFoundException("ConsentRecord", str(consent_id))

        # Ownership validation: caller must own record.patient_id
        from app.services.patient_service import PatientService
        from app.core.exceptions import PermissionDeniedException
        caller_patient = await PatientService.get_patient_by_user_id(db, patient_user_id)
        if record.patient_id != caller_patient.id:
            raise PermissionDeniedException("You do not have permission to grant this consent request.")

        now = datetime.now(timezone.utc)
        record.status = ConsentStatus.GRANTED
        record.granted_at = now
        record.expires_at = now + timedelta(days=data.duration_days)
        await db.flush()

        await AuditService.log_event(
            db, action="GRANT_PATIENT_CONSENT", resource_type="ConsentRecord", resource_id=str(record.id), actor_id=patient_user_id
        )
        return record

    @staticmethod
    async def revoke_consent(
        db: AsyncSession, consent_id: uuid.UUID, patient_user_id: uuid.UUID
    ) -> ConsentRecord:
        """Revoke active consent immediately."""
        stmt = select(ConsentRecord).where(ConsentRecord.id == consent_id)
        result = await db.execute(stmt)
        record = result.scalar_one_or_none()
        if not record:
            raise ResourceNotFoundException("ConsentRecord", str(consent_id))

        # Ownership validation: caller must own record.patient_id
        from app.services.patient_service import PatientService
        from app.core.exceptions import PermissionDeniedException
        caller_patient = await PatientService.get_patient_by_user_id(db, patient_user_id)
        if record.patient_id != caller_patient.id:
            raise PermissionDeniedException("You do not have permission to revoke this consent record.")

        record.status = ConsentStatus.REVOKED
        record.revoked_at = datetime.now(timezone.utc)
        await db.flush()

        await AuditService.log_event(
            db, action="REVOKE_PATIENT_CONSENT", resource_type="ConsentRecord", resource_id=str(record.id), actor_id=patient_user_id
        )
        return record


    @staticmethod
    async def check_active_consent(
        db: AsyncSession, patient_id: uuid.UUID, requester_user_id: uuid.UUID, scope: ConsentScope
    ) -> bool:
        """Check if an unexpired, granted consent record exists."""
        now = datetime.now(timezone.utc)
        stmt = select(ConsentRecord).where(
            ConsentRecord.patient_id == patient_id,
            ConsentRecord.requester_user_id == requester_user_id,
            ConsentRecord.data_scope.in_([scope, ConsentScope.FULL_TIMELINE]),
            ConsentRecord.status == ConsentStatus.GRANTED,
            ConsentRecord.expires_at > now,
            ConsentRecord.revoked_at.is_(None),
        )
        result = await db.execute(stmt)
        return result.scalar_one_or_none() is not None

    @staticmethod
    async def get_patient_consents(
        db: AsyncSession,
        patient_id: uuid.UUID,
        requesting_user_id: uuid.UUID,
        role: Optional[str] = None,
    ) -> List[ConsentRecord]:
        """Fetch all consent records for a patient with authorization checks."""
        from app.services.patient_service import PatientService
        from app.core.exceptions import PermissionDeniedException

        if role == "PATIENT":
            caller_patient = await PatientService.get_patient_by_user_id(db, requesting_user_id)
            if patient_id != caller_patient.id:
                raise PermissionDeniedException("Patients can only view their own consent records.")

        stmt = (
            select(ConsentRecord)
            .where(ConsentRecord.patient_id == patient_id)
            .order_by(ConsentRecord.created_at.desc())
        )
        result = await db.execute(stmt)
        return list(result.scalars().all())
