import pytest
import asyncio
from datetime import datetime, date, timezone, timedelta
import uuid
from sqlalchemy import select
from sqlalchemy.ext.asyncio import async_sessionmaker

from app.models.enums import UserRole, QueuePriority, QueueStatus
from app.schemas.auth import UserRegister
from app.schemas.appointment import AppointmentBookRequest
from app.schemas.queue import TokenGenerateRequest
from app.services.auth_service import AuthService
from app.services.patient_service import PatientService
from app.services.appointment_service import AppointmentService
from app.services.queue_service import QueueService
from app.core.exceptions import ConflictException


@pytest.mark.asyncio
async def test_real_postgres_concurrent_token_generation(pg_engine):
    """A. Test queue token generation concurrency: 10 concurrent requests yield unique sequential tokens without duplication."""
    session_factory = async_sessionmaker(pg_engine, expire_on_commit=False)

    from app.models.clinic import Clinic, Department, Doctor

    # Create real parent clinic, department, and doctor in PostgreSQL
    async with session_factory() as session:
        clinic = Clinic(id=uuid.uuid4(), name="Conc Clinic 1", address="123 Main St", phone="555-0001")
        dept = Department(id=uuid.uuid4(), clinic_id=clinic.id, name="Conc Dept 1", code="C1")
        doc_user = await AuthService.register_user(session, UserRegister(email=f"conc_doc_1_{uuid.uuid4().hex[:6]}@clinic.com", password="Password123!", full_name="Conc Doctor 1", role=UserRole.DOCTOR))
        doctor = Doctor(id=uuid.uuid4(), user_id=doc_user.id, clinic_id=clinic.id, department_id=dept.id, full_name="Conc Doctor 1", license_number=f"LIC-{uuid.uuid4().hex[:8]}", specialization="General Medicine")
        session.add_all([clinic, dept, doctor])
        await session.commit()

        clinic_id = clinic.id
        dept_id = dept.id
        doctor_id = doctor.id

        patient_tuples = []  # (patient_id, user_id)
        for i in range(10):
            reg = UserRegister(email=f"pg_conc_pat_{i}_{uuid.uuid4().hex[:6]}@clinic.com", password="Password123!", full_name=f"Patient {i}", role=UserRole.PATIENT)
            u = await AuthService.register_user(session, reg)
            p = await PatientService.get_patient_by_user_id(session, u.id)
            patient_tuples.append((p.id, u.id))
        await session.commit()

    # Define task generating token in an isolated session
    async def generate(pid, uid):
        async with session_factory() as s:
            try:
                req = TokenGenerateRequest(clinic_id=clinic_id, department_id=dept_id, doctor_id=doctor_id, patient_id=pid, priority=QueuePriority.NORMAL)
                entry = await QueueService.generate_token(s, req, actor_id=uid)
                await s.commit()
                return entry.token_number
            except Exception as e:
                await s.rollback()
                raise e

    # Launch 10 concurrent requests
    token_numbers = await asyncio.gather(*[generate(pid, uid) for pid, uid in patient_tuples])

    # Assert 10 unique tokens from 1 to 10
    assert len(token_numbers) == 10
    assert len(set(token_numbers)) == 10, f"Duplicate tokens detected: {token_numbers}"
    assert sorted(token_numbers) == list(range(1, 11))


@pytest.mark.asyncio
async def test_real_postgres_concurrent_call_next(pg_engine):
    """B. Test call-next concurrency: 5 concurrent staff callers claiming waiting queue entries."""
    session_factory = async_sessionmaker(pg_engine, expire_on_commit=False)

    from app.models.clinic import Clinic, Department, Doctor

    # Create real parent clinic, department, doctor, staff
    async with session_factory() as session:
        clinic = Clinic(id=uuid.uuid4(), name="Conc Clinic 2", address="123 Main St", phone="555-0002")
        dept = Department(id=uuid.uuid4(), clinic_id=clinic.id, name="Conc Dept 2", code="C2")
        doc_user = await AuthService.register_user(session, UserRegister(email=f"conc_doc_2_{uuid.uuid4().hex[:6]}@clinic.com", password="Password123!", full_name="Conc Doctor 2", role=UserRole.DOCTOR))
        doctor = Doctor(id=uuid.uuid4(), user_id=doc_user.id, clinic_id=clinic.id, department_id=dept.id, full_name="Conc Doctor 2", license_number=f"LIC-{uuid.uuid4().hex[:8]}", specialization="General Medicine")
        staff_user = await AuthService.register_user(session, UserRegister(email=f"conc_staff_{uuid.uuid4().hex[:6]}@clinic.com", password="Password123!", full_name="Conc Staff", role=UserRole.STAFF))
        session.add_all([clinic, dept, doctor])
        await session.commit()

        clinic_id = clinic.id
        dept_id = dept.id
        doctor_id = doctor.id
        staff_actor_id = staff_user.id

        # Create 5 waiting queue tokens with real patient profiles
        for i in range(5):
            pat_u = await AuthService.register_user(session, UserRegister(email=f"conc_pat_{i}_{uuid.uuid4().hex[:6]}@clinic.com", password="Password123!", full_name=f"Patient {i}", role=UserRole.PATIENT))
            patient = await PatientService.get_patient_by_user_id(session, pat_u.id)
            req = TokenGenerateRequest(clinic_id=clinic_id, department_id=dept_id, doctor_id=doctor_id, patient_id=patient.id, priority=QueuePriority.NORMAL)
            await QueueService.generate_token(session, req, actor_id=pat_u.id)
        await session.commit()

    # Define concurrent call-next task
    async def call_task():
        async with session_factory() as s:
            try:
                entry = await QueueService.call_next_patient(s, clinic_id, dept_id, doctor_id, actor_id=staff_actor_id)
                await s.commit()
                return entry.id
            except Exception:
                await s.rollback()
                return None

    # Execute 5 concurrent call next tasks
    called_ids = await asyncio.gather(*[call_task() for _ in range(5)])

    # Filter out successful calls
    successful_calls = [cid for cid in called_ids if cid is not None]

    # Exactly 5 unique queue entries were claimed, no double-calling
    assert len(successful_calls) == 5
    assert len(set(successful_calls)) == 5


from sqlalchemy.exc import IntegrityError


@pytest.mark.asyncio
async def test_real_postgres_concurrent_appointment_booking(pg_engine):
    """C. Test concurrent appointment booking: 5 patients trying to book the exact same doctor slot concurrently."""
    session_factory = async_sessionmaker(pg_engine, expire_on_commit=False)

    from app.models.clinic import Clinic, Department, Doctor

    # Create real parent clinic, department, doctor
    async with session_factory() as session:
        clinic = Clinic(id=uuid.uuid4(), name="Conc Clinic 3", address="123 Main St", phone="555-0003")
        dept = Department(id=uuid.uuid4(), clinic_id=clinic.id, name="Conc Dept 3", code="C3")
        doc_user = await AuthService.register_user(session, UserRegister(email=f"conc_doc_3_{uuid.uuid4().hex[:6]}@clinic.com", password="Password123!", full_name="Conc Doctor 3", role=UserRole.DOCTOR))
        doctor = Doctor(id=uuid.uuid4(), user_id=doc_user.id, clinic_id=clinic.id, department_id=dept.id, full_name="Conc Doctor 3", license_number=f"LIC-{uuid.uuid4().hex[:8]}", specialization="General Medicine")
        session.add_all([clinic, dept, doctor])

        patient_tuples = []
        for i in range(5):
            pat_u = await AuthService.register_user(session, UserRegister(email=f"conc_book_pat_{i}_{uuid.uuid4().hex[:6]}@clinic.com", password="Password123!", full_name=f"Patient {i}", role=UserRole.PATIENT))
            patient = await PatientService.get_patient_by_user_id(session, pat_u.id)
            patient_tuples.append((patient.id, pat_u.id))
        await session.commit()

        doctor_id = doctor.id
        clinic_id = clinic.id
        dept_id = dept.id

    scheduled_start = datetime.now(timezone.utc) + timedelta(days=5)
    scheduled_end = scheduled_start + timedelta(minutes=15)

    book_req = AppointmentBookRequest(
        doctor_id=doctor_id,
        clinic_id=clinic_id,
        department_id=dept_id,
        scheduled_start=scheduled_start,
        scheduled_end=scheduled_end,
        reason="Concurrent slot test",
    )

    async def book_slot(pid, uid):
        async with session_factory() as s:
            try:
                app = await AppointmentService.book_appointment(s, patient_id=pid, data=book_req, actor_id=uid)
                await s.commit()
                return "SUCCESS"
            except (ConflictException, IntegrityError):
                await s.rollback()
                return "DOUBLE_BOOKED_PREVENTED"
            except Exception as e:
                await s.rollback()
                return f"ERROR: {type(e).__name__}"

    # 5 concurrent patients attempt to book the exact same slot
    results = await asyncio.gather(*[book_slot(pid, uid) for pid, uid in patient_tuples])

    # Exactly 1 succeeds, 4 are blocked
    successes = [r for r in results if r == "SUCCESS"]
    blocked = [r for r in results if r == "DOUBLE_BOOKED_PREVENTED"]

    assert len(successes) == 1, f"Expected 1 success, got {len(successes)}. Results: {results}"
    assert len(blocked) == 4, f"Expected 4 blocked, got {len(blocked)}. Results: {results}"
