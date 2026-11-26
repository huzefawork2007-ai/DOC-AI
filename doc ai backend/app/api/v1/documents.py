import uuid
from typing import List
from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.dependencies import get_token_payload
from app.schemas.document import DocumentUploadRequest, DocumentUploadUrlResponse, DocumentDownloadUrlResponse, DocumentResponse
from app.services.document_service import DocumentService

router = APIRouter(prefix="/documents", tags=["Medical Documents"])


@router.post("/upload-url", response_model=DocumentUploadUrlResponse, status_code=status.HTTP_201_CREATED)
async def request_upload_url(
    data: DocumentUploadRequest,
    payload: dict = Depends(get_token_payload),
    db: AsyncSession = Depends(get_db),
):
    """Request a short-lived S3 pre-signed PUT URL for uploading medical files."""
    user_id = uuid.UUID(payload["sub"])
    role = payload.get("role")
    if role == "PATIENT":
        from app.services.patient_service import PatientService
        from app.core.exceptions import PermissionDeniedException
        caller_patient = await PatientService.get_patient_by_user_id(db, user_id)
        if data.patient_id and data.patient_id != caller_patient.id:
            raise PermissionDeniedException("Patients can only upload documents for their own profile.")
        data.patient_id = caller_patient.id

    return await DocumentService.request_upload_url(db, data=data, uploader_user_id=user_id)


@router.get("/{id}/download-url", response_model=DocumentDownloadUrlResponse)
async def generate_download_url(
    id: uuid.UUID,
    payload: dict = Depends(get_token_payload),
    db: AsyncSession = Depends(get_db),
):
    """Request a short-lived S3 pre-signed GET URL for downloading private medical files."""
    user_id = uuid.UUID(payload["sub"])
    role = payload.get("role")
    return await DocumentService.generate_download_url(
        db, document_id=id, requesting_user_id=user_id, role=role
    )


@router.get("/patient/{patient_id}", response_model=List[DocumentResponse])
async def get_patient_documents(
    patient_id: uuid.UUID,
    payload: dict = Depends(get_token_payload),
    db: AsyncSession = Depends(get_db),
):
    """Fetch patient medical documents metadata."""
    user_id = uuid.UUID(payload["sub"])
    role = payload.get("role")
    return await DocumentService.get_patient_documents(
        db, patient_id=patient_id, requesting_user_id=user_id, role=role
    )
