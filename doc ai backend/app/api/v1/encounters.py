import uuid
from typing import List
from fastapi import APIRouter, Depends, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.dependencies import get_token_payload, require_roles
from app.models.clinic import Doctor
from app.schemas.encounter import EncounterCreate, EncounterResponse
from app.services.encounter_service import EncounterService

router = APIRouter(prefix="/encounters", tags=["Encounters"])


@router.post("/", response_model=EncounterResponse, status_code=status.HTTP_201_CREATED)
async def create_encounter(
    data: EncounterCreate,
    payload: dict = Depends(require_roles(["DOCTOR"])),
    db: AsyncSession = Depends(get_db),
):
    """Doctor creates an immutable clinical consultation encounter record."""
    user_id = uuid.UUID(payload["sub"])
    doc_stmt = select(Doctor).where(Doctor.user_id == user_id)
    doc_res = await db.execute(doc_stmt)
    doctor = doc_res.scalar_one()

    return await EncounterService.create_encounter(db, data=data, doctor_id=doctor.id, actor_id=user_id)


@router.get("/patient/{patient_id}", response_model=List[EncounterResponse])
async def get_patient_encounters(
    patient_id: uuid.UUID,
    payload: dict = Depends(require_roles(["DOCTOR", "STAFF", "ADMIN", "PATIENT"])),
    db: AsyncSession = Depends(get_db),
):
    """Fetch patient clinical encounter timeline."""
    user_id = uuid.UUID(payload["sub"])
    role = payload.get("role")

    if role == "PATIENT":
        from app.services.patient_service import PatientService
        from app.core.exceptions import PermissionDeniedException
        caller_patient = await PatientService.get_patient_by_user_id(db, user_id)
        if patient_id != caller_patient.id:
            raise PermissionDeniedException("Patients can only view their own clinical encounters.")

    return await EncounterService.get_patient_encounters(db, patient_id=patient_id)
