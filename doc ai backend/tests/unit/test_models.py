import pytest
import asyncio
from datetime import datetime, date, time, timezone, timedelta
import uuid
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, async_sessionmaker
from app.core.database import Base
from app.models import (
    User, UserRole, UserSession, Clinic, Department, Doctor, Staff, DoctorAvailability,
    Patient, PatientReportedHistory, Appointment, AppointmentStatus, QueueEntry, QueueStatus,
    QueuePriority, Encounter, Prescription, PrescriptionItem, MedicalDocument, DocumentType,
    ConsentRecord, ConsentScope, ConsentStatus, AuditLog
)


@pytest.mark.asyncio
async def test_model_schema_creation_and_mapping():
    """Verify that all models compile, map fields, and generate tables correctly."""
    engine = create_async_engine("sqlite+aiosqlite:///:memory:", echo=False)
    
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
        
    async_session = async_sessionmaker(engine, expire_on_commit=False)
    
    async with async_session() as session:
        # Create User
        user = User(
            email="test_doctor@clinic.com",
            password_hash="hashed_pw",
            role=UserRole.DOCTOR,
        )
        session.add(user)
        await session.commit()
        assert user.id is not None
        assert user.role == UserRole.DOCTOR

        # Create Clinic & Department
        clinic = Clinic(name="Central Clinic", address="123 Main St", phone="555-0100")
        session.add(clinic)
        await session.commit()
        
        dept = Department(clinic_id=clinic.id, name="Cardiology", code="CARD")
        session.add(dept)
        await session.commit()
        assert dept.id is not None

        # Create Doctor
        doctor = Doctor(
            user_id=user.id,
            clinic_id=clinic.id,
            department_id=dept.id,
            full_name="Dr. Jane Smith",
            license_number="MD-998877",
            specialization="Cardiology",
        )
        session.add(doctor)
        await session.commit()
        assert doctor.id is not None

        # Create Patient User & Patient Profile
        patient_user = User(email="patient@test.com", password_hash="hashed_pw", role=UserRole.PATIENT)
        session.add(patient_user)
        await session.commit()
        
        patient = Patient(
            user_id=patient_user.id,
            full_name="John Doe",
            dob=date(1990, 5, 15),
            gender="MALE",
            phone="555-0200",
        )
        session.add(patient)
        await session.commit()
        assert patient.id is not None

        # Create Patient Reported History (unverified)
        history = PatientReportedHistory(
            patient_id=patient.id,
            reported_condition="Hypertension",
            reported_allergies="Penicillin",
            is_verified=False
        )
        session.add(history)
        await session.commit()
        assert history.is_verified is False

        # Create Appointment
        now = datetime.now(timezone.utc)
        appointment = Appointment(
            patient_id=patient.id,
            doctor_id=doctor.id,
            clinic_id=clinic.id,
            department_id=dept.id,
            scheduled_start=now,
            scheduled_end=now + timedelta(minutes=15),
            status=AppointmentStatus.CONFIRMED
        )
        session.add(appointment)
        await session.commit()
        assert appointment.id is not None

        # Create QueueEntry
        queue_entry = QueueEntry(
            clinic_id=clinic.id,
            department_id=dept.id,
            doctor_id=doctor.id,
            patient_id=patient.id,
            appointment_id=appointment.id,
            queue_date=date.today(),
            token_number=1,
            priority=QueuePriority.NORMAL,
            status=QueueStatus.WAITING
        )
        session.add(queue_entry)
        await session.commit()
        assert queue_entry.token_number == 1

        # Create Encounter & Prescription
        encounter = Encounter(
            patient_id=patient.id,
            doctor_id=doctor.id,
            appointment_id=appointment.id,
            chief_complaint="Chest tightness",
            observations="Normal BP"
        )
        session.add(encounter)
        await session.commit()

        prescription = Prescription(
            encounter_id=encounter.id,
            patient_id=patient.id,
            doctor_id=doctor.id,
            general_instructions="Take medications after meals."
        )
        session.add(prescription)
        await session.commit()

        rx_item = PrescriptionItem(
            prescription_id=prescription.id,
            medication_name="Aspirin",
            dosage="75mg",
            frequency="Once daily",
            duration_days=30
        )
        session.add(rx_item)
        await session.commit()

        # Audit Log
        audit = AuditLog(
            actor_id=user.id,
            action="CREATE_PRESCRIPTION",
            resource_type="Prescription",
            resource_id=str(prescription.id),
            status="SUCCESS"
        )
        session.add(audit)
        await session.commit()
        assert audit.id is not None

    await engine.dispose()
