import pytest
from datetime import date, datetime, timezone, timedelta
import uuid
from pydantic import ValidationError
from app.models.enums import UserRole, QueuePriority, QueueStatus, ConsentScope
from app.schemas.auth import UserRegister, UserLogin, TokenResponse
from app.schemas.patient import PatientCreate
from app.schemas.appointment import AppointmentBookRequest, AppointmentCancelRequest
from app.schemas.prescription import PrescriptionItemCreate, PrescriptionCreate
from app.schemas.document import DocumentUploadRequest


def test_user_register_schema_validation():
    valid = UserRegister(
        email="doctor@clinic.com",
        password="SecurePassword123!",
        full_name="Dr. Smith",
        role=UserRole.DOCTOR,
    )
    assert valid.email == "doctor@clinic.com"
    assert valid.role == UserRole.DOCTOR

    with pytest.raises(ValidationError):
        UserRegister(
            email="invalid-email",
            password="short",
            full_name="A",
        )


def test_patient_create_schema():
    patient = PatientCreate(
        full_name="Jane Doe",
        dob=date(1995, 8, 20),
        gender="FEMALE",
        phone="555-0199",
    )
    assert patient.full_name == "Jane Doe"
    assert patient.dob == date(1995, 8, 20)


def test_prescription_create_schema_min_items():
    now_id = uuid.uuid4()
    item = PrescriptionItemCreate(
        medication_name="Amoxicillin",
        dosage="500mg",
        route="ORAL",
        frequency="Three times daily",
        duration_days=7,
    )
    rx = PrescriptionCreate(
        encounter_id=now_id,
        patient_id=now_id,
        doctor_id=now_id,
        items=[item],
    )
    assert len(rx.items) == 1
    assert rx.items[0].duration_days == 7

    with pytest.raises(ValidationError):
        PrescriptionCreate(
            encounter_id=now_id,
            patient_id=now_id,
            doctor_id=now_id,
            items=[],  # Empty list violates min_items=1 constraint
        )


def test_document_upload_request_checksum_validation():
    valid_hash = "a" * 64
    doc = DocumentUploadRequest(
        patient_id=uuid.uuid4(),
        file_name="blood_report.pdf",
        file_size=1024 * 1024,
        mime_type="application/pdf",
        checksum_sha256=valid_hash,
    )
    assert doc.checksum_sha256 == valid_hash

    with pytest.raises(ValidationError):
        DocumentUploadRequest(
            patient_id=uuid.uuid4(),
            file_name="scan.jpg",
            file_size=1024,
            mime_type="image/jpeg",
            checksum_sha256="short_hash",
        )
