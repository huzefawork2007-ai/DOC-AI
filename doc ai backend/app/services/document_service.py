import uuid
from typing import Optional, List
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
import boto3
from botocore.config import Config

from app.core.config import settings
from app.core.exceptions import PermissionDeniedException, ResourceNotFoundException, ValidationException
from app.models.medical_document import MedicalDocument
from app.schemas.document import DocumentUploadRequest, DocumentUploadUrlResponse, DocumentDownloadUrlResponse
from app.services.audit_service import AuditService

ALLOWED_MIME_TYPES = {
    "application/pdf",
    "image/jpeg",
    "image/png",
    "image/dicom",
    "application/dicom",
}


def get_s3_client(public: bool = False):
    """Build S3 client for private object storage or client-facing presigned URLs."""
    endpoint = (
        (settings.S3_PUBLIC_ENDPOINT_URL or settings.S3_ENDPOINT_URL)
        if public
        else settings.S3_ENDPOINT_URL
    )
    return boto3.client(
        "s3",
        endpoint_url=endpoint,
        aws_access_key_id=settings.S3_ACCESS_KEY,
        aws_secret_access_key=settings.S3_SECRET_KEY,
        region_name=settings.S3_REGION,
        config=Config(signature_version="s3v4"),
    )


class DocumentService:
    @staticmethod
    async def request_upload_url(
        db: AsyncSession, data: DocumentUploadRequest, uploader_user_id: uuid.UUID
    ) -> DocumentUploadUrlResponse:
        """Validate upload metadata and issue S3 pre-signed PUT URL."""
        if data.mime_type.lower() not in ALLOWED_MIME_TYPES:
            raise ValidationException(f"Disallowed MIME type '{data.mime_type}'. Supported: {ALLOWED_MIME_TYPES}")

        doc_id = uuid.uuid4()
        storage_key = f"patients/{data.patient_id}/{doc_id}_{data.file_name}"

        s3_client = get_s3_client(public=True)
        upload_url = s3_client.generate_presigned_url(
            "put_object",
            Params={
                "Bucket": settings.S3_BUCKET_NAME,
                "Key": storage_key,
                "ContentType": data.mime_type,
            },
            ExpiresIn=300,  # 5 minutes
        )

        document = MedicalDocument(
            id=doc_id,
            patient_id=data.patient_id,
            uploaded_by_user_id=uploader_user_id,
            document_type=data.document_type,
            storage_key=storage_key,
            file_name=data.file_name,
            file_size=data.file_size,
            mime_type=data.mime_type,
            checksum_sha256=data.checksum_sha256,
        )
        db.add(document)
        await db.flush()

        await AuditService.log_event(
            db, action="REQUEST_DOCUMENT_UPLOAD", resource_type="MedicalDocument", resource_id=str(doc_id), actor_id=uploader_user_id
        )

        return DocumentUploadUrlResponse(
            document_id=doc_id,
            upload_url=upload_url,
            storage_key=storage_key,
            expires_in=300,
        )

    @staticmethod
    async def generate_download_url(
        db: AsyncSession,
        document_id: uuid.UUID,
        requesting_user_id: uuid.UUID,
        role: Optional[str] = None,
    ) -> DocumentDownloadUrlResponse:
        """Issue short-lived S3 pre-signed download URL following strict authorization & consent checks."""
        stmt = select(MedicalDocument).where(MedicalDocument.id == document_id)
        result = await db.execute(stmt)
        doc = result.scalar_one_or_none()
        if not doc:
            raise ResourceNotFoundException("MedicalDocument", str(document_id))

        # Authorization check: Pre-signed URL MUST NEVER be generated before authorization succeeds.
        from app.services.patient_service import PatientService
        from app.services.consent_service import ConsentService
        from app.models.enums import ConsentScope
        from app.core.exceptions import PermissionDeniedException, ConsentRequiredException

        is_authorized = False

        if doc.uploaded_by_user_id == requesting_user_id:
            is_authorized = True
        elif role == "PATIENT":
            caller_patient = await PatientService.get_patient_by_user_id(db, requesting_user_id)
            if doc.patient_id == caller_patient.id:
                is_authorized = True
            else:
                raise PermissionDeniedException("Patients can only download their own medical documents.")
        elif role in {"DOCTOR", "STAFF"}:
            # Check for active patient consent
            has_consent = await ConsentService.check_active_consent(
                db,
                patient_id=doc.patient_id,
                requester_user_id=requesting_user_id,
                scope=ConsentScope.FULL_TIMELINE,
            )
            if has_consent:
                is_authorized = True
            else:
                raise ConsentRequiredException("Active patient consent required to download this medical document.")
        elif role == "ADMIN":
            is_authorized = True

        if not is_authorized:
            raise PermissionDeniedException("You do not have permission to download this document.")

        s3_client = get_s3_client(public=True)
        download_url = s3_client.generate_presigned_url(
            "get_object",
            Params={
                "Bucket": settings.S3_BUCKET_NAME,
                "Key": doc.storage_key,
            },
            ExpiresIn=300,  # 5 minutes
        )

        await AuditService.log_event(
            db, action="ACCESS_MEDICAL_DOCUMENT", resource_type="MedicalDocument", resource_id=str(doc.id), actor_id=requesting_user_id
        )

        return DocumentDownloadUrlResponse(
            document_id=doc.id,
            download_url=download_url,
            expires_in=300,
        )

    @staticmethod
    async def get_patient_documents(
        db: AsyncSession,
        patient_id: uuid.UUID,
        requesting_user_id: uuid.UUID,
        role: Optional[str] = None,
    ) -> List[MedicalDocument]:
        """List patient medical documents metadata with authorization checks."""
        from app.services.patient_service import PatientService
        from app.services.consent_service import ConsentService
        from app.models.enums import ConsentScope
        from app.core.exceptions import PermissionDeniedException

        if role == "PATIENT":
            caller_patient = await PatientService.get_patient_by_user_id(db, requesting_user_id)
            if patient_id != caller_patient.id:
                raise PermissionDeniedException("Patients can only view their own medical documents.")
        elif role in {"DOCTOR", "STAFF"}:
            has_consent = await ConsentService.check_active_consent(
                db,
                patient_id=patient_id,
                requester_user_id=requesting_user_id,
                scope=ConsentScope.FULL_TIMELINE,
            )
            if not has_consent:
                raise PermissionDeniedException("Active patient consent required to view patient medical documents.")
        elif role == "ADMIN":
            pass

        stmt = (
            select(MedicalDocument)
            .where(MedicalDocument.patient_id == patient_id)
            .order_by(MedicalDocument.created_at.desc())
        )
        result = await db.execute(stmt)
        return list(result.scalars().all())

