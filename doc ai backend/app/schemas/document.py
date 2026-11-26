from datetime import datetime
import uuid
from typing import Optional
from pydantic import BaseModel, Field, ConfigDict
from app.models.enums import DocumentType


class DocumentUploadRequest(BaseModel):
    patient_id: uuid.UUID
    document_type: DocumentType = DocumentType.OTHER
    file_name: str = Field(..., min_length=1, max_length=255)
    file_size: int = Field(..., gt=0, le=50 * 1024 * 1024)  # 50 MB max limit
    mime_type: str = Field(..., max_length=100)
    checksum_sha256: str = Field(..., min_length=64, max_length=64)


class DocumentUploadUrlResponse(BaseModel):
    document_id: uuid.UUID
    upload_url: str
    storage_key: str
    expires_in: int


class DocumentDownloadUrlResponse(BaseModel):
    document_id: uuid.UUID
    download_url: str
    expires_in: int


class DocumentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    patient_id: uuid.UUID
    uploaded_by_user_id: uuid.UUID
    document_type: DocumentType
    storage_key: str
    file_name: str
    file_size: int
    mime_type: str
    checksum_sha256: str
    created_at: datetime
