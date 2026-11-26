import uuid
from typing import List, Optional
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.exceptions import ConflictException, ResourceNotFoundException
from app.models.prescription import Prescription, PrescriptionItem
from app.schemas.prescription import PrescriptionCreate
from app.services.audit_service import AuditService


class PrescriptionService:
    @staticmethod
    async def create_prescription(
        db: AsyncSession, data: PrescriptionCreate, doctor_id: uuid.UUID, actor_id: Optional[uuid.UUID] = None
    ) -> Prescription:
        """Create a structured prescription linked to a clinical encounter."""
        # Check if prescription already exists for encounter
        existing = await db.execute(select(Prescription).where(Prescription.encounter_id == data.encounter_id))
        if existing.scalar_one_or_none():
            raise ConflictException("A prescription already exists for this clinical encounter.")

        prescription = Prescription(
            encounter_id=data.encounter_id,
            patient_id=data.patient_id,
            doctor_id=doctor_id,
            general_instructions=data.general_instructions,
        )
        db.add(prescription)
        await db.flush()

        for item_data in data.items:
            item = PrescriptionItem(
                prescription_id=prescription.id,
                medication_name=item_data.medication_name,
                dosage=item_data.dosage,
                route=item_data.route,
                frequency=item_data.frequency,
                duration_days=item_data.duration_days,
                instructions=item_data.instructions,
            )
            db.add(item)

        await db.flush()

        await AuditService.log_event(
            db, action="CREATE_PRESCRIPTION", resource_type="Prescription", resource_id=str(prescription.id), actor_id=actor_id
        )

        return await PrescriptionService.get_prescription_by_id(db, prescription.id)

    @staticmethod
    async def get_prescription_by_id(db: AsyncSession, prescription_id: uuid.UUID) -> Prescription:
        """Fetch prescription with preloaded items."""
        stmt = (
            select(Prescription)
            .where(Prescription.id == prescription_id)
            .options(selectinload(Prescription.items))
        )
        result = await db.execute(stmt)
        rx = result.scalar_one_or_none()
        if not rx:
            raise ResourceNotFoundException("Prescription", str(prescription_id))
        return rx
