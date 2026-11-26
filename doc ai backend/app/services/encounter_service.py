import uuid
from typing import List, Optional
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import ResourceNotFoundException, ValidationException
from app.models.encounter import Encounter
from app.schemas.encounter import EncounterCreate
from app.services.audit_service import AuditService


class EncounterService:
    @staticmethod
    async def create_encounter(
        db: AsyncSession, data: EncounterCreate, doctor_id: uuid.UUID, actor_id: Optional[uuid.UUID] = None
    ) -> Encounter:
        """Create an immutable clinical consultation encounter record."""
        encounter = Encounter(
            patient_id=data.patient_id,
            doctor_id=doctor_id,
            appointment_id=data.appointment_id,
            chief_complaint=data.chief_complaint,
            vitals=data.vitals,
            observations=data.observations,
            assessment=data.assessment,
            treatment_plan=data.treatment_plan,
            followup_notes=data.followup_notes,
        )
        db.add(encounter)
        await db.flush()

        await AuditService.log_event(
            db, action="CREATE_CLINICAL_ENCOUNTER", resource_type="Encounter", resource_id=str(encounter.id), actor_id=actor_id
        )
        return encounter

    @staticmethod
    async def get_encounter_by_id(db: AsyncSession, encounter_id: uuid.UUID) -> Encounter:
        """Fetch encounter by ID."""
        stmt = select(Encounter).where(Encounter.id == encounter_id)
        result = await db.execute(stmt)
        encounter = result.scalar_one_or_none()
        if not encounter:
            raise ResourceNotFoundException("Encounter", str(encounter_id))
        return encounter

    @staticmethod
    async def get_patient_encounters(db: AsyncSession, patient_id: uuid.UUID) -> List[Encounter]:
        """Fetch patient clinical encounter timeline."""
        stmt = select(Encounter).where(Encounter.patient_id == patient_id).order_by(Encounter.created_at.desc())
        result = await db.execute(stmt)
        return list(result.scalars().all())
