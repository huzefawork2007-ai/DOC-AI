from datetime import datetime, timezone
import uuid
from typing import List
from fastapi import APIRouter, Depends, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.dependencies import get_token_payload, require_roles
from app.models.clinic import Doctor
from app.schemas.prescription import PrescriptionCreate, PrescriptionResponse
from app.services.prescription_service import PrescriptionService
from app.services.realtime_service import queue_ws_manager

router = APIRouter(prefix="/prescriptions", tags=["Prescriptions"])


@router.post("/", response_model=PrescriptionResponse, status_code=status.HTTP_201_CREATED)
async def create_prescription(
    data: PrescriptionCreate,
    payload: dict = Depends(require_roles(["DOCTOR"])),
    db: AsyncSession = Depends(get_db),
):
    """Doctor creates a structured prescription linked to a clinical encounter."""
    user_id = uuid.UUID(payload["sub"])
    doc_stmt = select(Doctor).where(Doctor.user_id == user_id)
    doc_res = await db.execute(doc_stmt)
    doctor = doc_res.scalar_one()

    prescription = await PrescriptionService.create_prescription(db, data=data, doctor_id=doctor.id, actor_id=user_id)

    # Broadcast PRESCRIPTION_CREATED event directly to the patient's personal channel
    await queue_ws_manager.broadcast_to_channels(
        [f"patient:{prescription.patient_id}"],
        {
            "event": "PRESCRIPTION_CREATED",
            "data": {
                "prescription_id": str(prescription.id),
                "patient_id": str(prescription.patient_id),
                "encounter_id": str(prescription.encounter_id),
                "timestamp": datetime.now(timezone.utc).isoformat(),
            },
        },
    )

    return prescription


@router.get("/{id}", response_model=PrescriptionResponse)
async def get_prescription(
    id: uuid.UUID,
    payload: dict = Depends(get_token_payload),
    db: AsyncSession = Depends(get_db),
):
    """Fetch structured prescription details."""
    return await PrescriptionService.get_prescription_by_id(db, prescription_id=id)
