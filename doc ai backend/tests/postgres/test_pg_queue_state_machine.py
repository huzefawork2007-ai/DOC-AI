import pytest
import uuid
from sqlalchemy.ext.asyncio import async_sessionmaker

from app.core.exceptions import ValidationException
from app.models.enums import UserRole, QueuePriority, QueueStatus
from app.schemas.auth import UserRegister
from app.schemas.queue import TokenGenerateRequest
from app.services.auth_service import AuthService
from app.services.patient_service import PatientService
from app.services.queue_service import QueueService


@pytest.mark.asyncio
async def test_real_postgres_queue_state_machine_transitions(pg_engine):
    """Test valid queue state machine transitions and rejection of invalid state jumps."""
    session_factory = async_sessionmaker(pg_engine, expire_on_commit=False)

    from app.models.clinic import Clinic, Department, Doctor

    async with session_factory() as session:
        clinic = Clinic(id=uuid.uuid4(), name="State Clinic 1", address="123 Main St", phone="555-0010")
        dept = Department(id=uuid.uuid4(), clinic_id=clinic.id, name="State Dept 1", code="S1")
        doc_u = await AuthService.register_user(session, UserRegister(email=f"state_doc_1_{uuid.uuid4().hex[:6]}@clinic.com", password="Password123!", full_name="State Doctor 1", role=UserRole.DOCTOR))
        doctor = Doctor(id=uuid.uuid4(), user_id=doc_u.id, clinic_id=clinic.id, department_id=dept.id, full_name="State Doctor 1", license_number=f"LIC-{uuid.uuid4().hex[:8]}", specialization="General Medicine")
        pat_u = await AuthService.register_user(session, UserRegister(email=f"state_pat_1_{uuid.uuid4().hex[:6]}@clinic.com", password="Password123!", full_name="State Patient 1", role=UserRole.PATIENT))
        patient = await PatientService.get_patient_by_user_id(session, pat_u.id)
        session.add_all([clinic, dept, doctor])
        await session.commit()

        clinic_id = clinic.id
        dept_id = dept.id
        doctor_id = doctor.id
        patient_id = patient.id

        actor_id = pat_u.id
        doc_actor_id = doc_u.id

        # 1. Generate Token -> WAITING
        req = TokenGenerateRequest(clinic_id=clinic_id, department_id=dept_id, doctor_id=doctor_id, patient_id=patient_id, priority=QueuePriority.NORMAL)
        entry = await QueueService.generate_token(session, req, actor_id=actor_id)
        assert entry.status == QueueStatus.WAITING

        # REJECT INVALID TRANSITION: Cannot jump directly from WAITING to COMPLETED
        with pytest.raises(ValidationException) as exc_info:
            await QueueService.complete_consultation(session, entry.id, actor_id=doc_actor_id)
        assert "not currently in consultation" in exc_info.value.message

        # 2. Call Next -> CALLED
        called = await QueueService.call_next_patient(session, clinic_id, dept_id, doctor_id, actor_id=doc_actor_id)
        assert called.id == entry.id
        assert called.status == QueueStatus.CALLED

        # 3. Start Consultation -> IN_CONSULTATION
        consulting = await QueueService.start_consultation(session, entry.id, actor_id=doc_actor_id)
        assert consulting.status == QueueStatus.IN_CONSULTATION

        # 4. Complete Consultation -> COMPLETED
        completed = await QueueService.complete_consultation(session, entry.id, actor_id=doc_actor_id)
        assert completed.status == QueueStatus.COMPLETED


@pytest.mark.asyncio
async def test_real_postgres_queue_reinsertion_flow(pg_engine):
    """Test late/skipped patient reinsertion flow: WAITING -> CALLED -> SKIPPED -> REINSERTED."""
    session_factory = async_sessionmaker(pg_engine, expire_on_commit=False)

    from app.models.clinic import Clinic, Department, Doctor

    async with session_factory() as session:
        clinic = Clinic(id=uuid.uuid4(), name="State Clinic 2", address="123 Main St", phone="555-0011")
        dept = Department(id=uuid.uuid4(), clinic_id=clinic.id, name="State Dept 2", code="S2")
        doc_u = await AuthService.register_user(session, UserRegister(email=f"state_doc_2_{uuid.uuid4().hex[:6]}@clinic.com", password="Password123!", full_name="State Doctor 2", role=UserRole.DOCTOR))
        doctor = Doctor(id=uuid.uuid4(), user_id=doc_u.id, clinic_id=clinic.id, department_id=dept.id, full_name="State Doctor 2", license_number=f"LIC-{uuid.uuid4().hex[:8]}", specialization="General Medicine")
        pat_u = await AuthService.register_user(session, UserRegister(email=f"state_pat_2_{uuid.uuid4().hex[:6]}@clinic.com", password="Password123!", full_name="State Patient 2", role=UserRole.PATIENT))
        patient = await PatientService.get_patient_by_user_id(session, pat_u.id)
        session.add_all([clinic, dept, doctor])
        await session.commit()

        clinic_id = clinic.id
        dept_id = dept.id
        doctor_id = doctor.id
        patient_id = patient.id
        actor_id = pat_u.id
        doc_actor_id = doc_u.id

        req = TokenGenerateRequest(clinic_id=clinic_id, department_id=dept_id, doctor_id=doctor_id, patient_id=patient_id, priority=QueuePriority.NORMAL)
        entry = await QueueService.generate_token(session, req, actor_id=actor_id)

        # Call patient
        await QueueService.call_next_patient(session, clinic_id, dept_id, doctor_id, actor_id=doc_actor_id)

        # Patient didn't respond -> Skip patient
        skipped = await QueueService.skip_patient(session, entry.id, actor_id=doc_actor_id)
        assert skipped.status == QueueStatus.SKIPPED

        # Patient arrives late -> Reinsert
        reinserted = await QueueService.reinsert_patient(session, entry.id, actor_id=doc_actor_id)
        assert reinserted.status == QueueStatus.REINSERTED
