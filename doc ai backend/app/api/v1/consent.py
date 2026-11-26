import uuid
from typing import List
from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.dependencies import get_token_payload, require_roles
from app.schemas.consent import ConsentRequestCreate, ConsentGrantRequest, ConsentResponse
from app.services.consent_service import ConsentService

router = APIRouter(prefix="/consent", tags=["Patient Consent"])


@router.post("/request", response_model=ConsentResponse, status_code=status.HTTP_201_CREATED)
async def request_consent(
    data: ConsentRequestCreate,
    payload: dict = Depends(require_roles(["DOCTOR", "STAFF"])),
    db: AsyncSession = Depends(get_db),
):
    """Doctor or Staff requests consent to access a patient's medical history."""
    requester_id = uuid.UUID(payload["sub"])
    return await ConsentService.request_consent(db, data=data, requester_user_id=requester_id)


@router.post("/{id}/grant", response_model=ConsentResponse)
async def grant_consent(
    id: uuid.UUID,
    data: ConsentGrantRequest,
    payload: dict = Depends(require_roles(["PATIENT"])),
    db: AsyncSession = Depends(get_db),
):
    """Patient grants consent to requester for a specified duration."""
    user_id = uuid.UUID(payload["sub"])
    return await ConsentService.grant_consent(db, consent_id=id, data=data, patient_user_id=user_id)


@router.post("/{id}/revoke", response_model=ConsentResponse)
async def revoke_consent(
    id: uuid.UUID,
    payload: dict = Depends(require_roles(["PATIENT"])),
    db: AsyncSession = Depends(get_db),
):
    """Patient revokes granted consent immediately."""
    user_id = uuid.UUID(payload["sub"])
    return await ConsentService.revoke_consent(db, consent_id=id, patient_user_id=user_id)


@router.get("/patient/{patient_id}", response_model=List[ConsentResponse])
async def get_patient_consents(
    patient_id: uuid.UUID,
    payload: dict = Depends(get_token_payload),
    db: AsyncSession = Depends(get_db),
):
    """Fetch all consent records for a patient."""
    user_id = uuid.UUID(payload["sub"])
    role = payload.get("role")
    return await ConsentService.get_patient_consents(
        db, patient_id=patient_id, requesting_user_id=user_id, role=role
    )
