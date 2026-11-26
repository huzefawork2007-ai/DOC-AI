import uuid
from typing import List
from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.dependencies import get_token_payload, require_roles
from app.schemas.patient import PatientResponse, PatientUpdate, PatientReportedHistoryCreate, PatientReportedHistoryResponse
from app.services.patient_service import PatientService

router = APIRouter(prefix="/patients", tags=["Patients"])


@router.get("/me", response_model=PatientResponse)
async def get_my_patient_profile(
    payload: dict = Depends(require_roles(["PATIENT"])), db: AsyncSession = Depends(get_db)
):
    """Fetch current authenticated patient profile."""
    user_id = uuid.UUID(payload["sub"])
    return await PatientService.get_patient_by_user_id(db, user_id)


@router.patch("/me", response_model=PatientResponse)
async def update_my_patient_profile(
    data: PatientUpdate,
    payload: dict = Depends(require_roles(["PATIENT"])),
    db: AsyncSession = Depends(get_db),
):
    """Update patient demographics (ordinary profile update). Cannot overwrite clinician-verified medical history."""
    user_id = uuid.UUID(payload["sub"])
    patient = await PatientService.get_patient_by_user_id(db, user_id)
    return await PatientService.update_patient_profile(db, patient.id, data, actor_id=user_id)


@router.post("/me/history", response_model=PatientReportedHistoryResponse, status_code=status.HTTP_201_CREATED)
async def add_self_reported_history(
    data: PatientReportedHistoryCreate,
    payload: dict = Depends(require_roles(["PATIENT"])),
    db: AsyncSession = Depends(get_db),
):
    """Add self-reported medical history (is_verified=False)."""
    user_id = uuid.UUID(payload["sub"])
    patient = await PatientService.get_patient_by_user_id(db, user_id)
    return await PatientService.add_patient_reported_history(db, patient.id, data, actor_id=user_id)


@router.get("/", response_model=List[PatientResponse])
async def list_patients(
    payload: dict = Depends(require_roles(["DOCTOR", "STAFF", "ADMIN"])),
    db: AsyncSession = Depends(get_db),
):
    """List patients for authorized clinical staff."""
    from sqlalchemy import select
    from sqlalchemy.orm import selectinload
    from app.models.patient import Patient
    stmt = (
        select(Patient)
        .options(selectinload(Patient.reported_histories))
        .order_by(Patient.created_at.desc())
        .limit(100)
    )
    result = await db.execute(stmt)
    return list(result.scalars().all())


@router.get("/{patient_id}", response_model=PatientResponse)
async def get_patient_by_id(
    patient_id: uuid.UUID,
    payload: dict = Depends(require_roles(["DOCTOR", "STAFF", "ADMIN"])),
    db: AsyncSession = Depends(get_db),
):
    """Fetch patient profile for authorized clinical staff."""
    return await PatientService.get_patient_by_id(db, patient_id)
