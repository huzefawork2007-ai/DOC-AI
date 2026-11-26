import pytest
import asyncio
from datetime import date, datetime, timezone, timedelta
import uuid
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker

from app.core.database import Base
from app.core.exceptions import AuthenticationException, ConflictException, ValidationException
from app.models.enums import UserRole, AppointmentStatus, QueuePriority, QueueStatus, ConsentScope, ConsentStatus
from app.schemas.auth import UserRegister
from app.schemas.appointment import AppointmentBookRequest
from app.schemas.queue import TokenGenerateRequest
from app.services.auth_service import AuthService
from app.services.patient_service import PatientService
from app.services.appointment_service import AppointmentService
from app.services.queue_service import QueueService
from app.services.consent_service import ConsentService


@pytest.mark.asyncio
async def test_auth_service_registration_and_theft_reuse_detection():
    """Verify user registration, login, token rotation, and refresh token theft reuse detection."""
    engine = create_async_engine("sqlite+aiosqlite:///:memory:", echo=False)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    async_session = async_sessionmaker(engine, expire_on_commit=False)

    async with async_session() as session:
        # 1. Register User
        reg_data = UserRegister(
            email="patient1@clinic.com",
            password="SecurePassword123!",
            full_name="Alice Brown",
            role=UserRole.PATIENT,
        )
        user = await AuthService.register_user(session, reg_data)
        assert user.email == "patient1@clinic.com"

        # 2. Login User
        tokens = await AuthService.authenticate_user(session, email="patient1@clinic.com", password="SecurePassword123!")
        assert tokens.access_token is not None
        assert tokens.refresh_token is not None

        # 3. Rotate Refresh Token (legitimate refresh)
        new_tokens = await AuthService.refresh_tokens(session, tokens.refresh_token)
        assert new_tokens.access_token != tokens.access_token

        # 4. REUSE DETECTION: Present old revoked refresh token -> must detect theft and raise exception
        with pytest.raises(AuthenticationException) as exc_info:
            await AuthService.refresh_tokens(session, tokens.refresh_token)
        assert "TOKEN_THEFT_DETECTED" in exc_info.value.code or "Compromised session" in exc_info.value.message

    await engine.dispose()


@pytest.mark.asyncio
async def test_appointment_double_booking_prevention():
    """Verify that booking two appointments for the same doctor at the same slot raises ConflictException."""
    engine = create_async_engine("sqlite+aiosqlite:///:memory:", echo=False)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    async_session = async_sessionmaker(engine, expire_on_commit=False)

    async with async_session() as session:
        patient_id = uuid.uuid4()
        doctor_id = uuid.uuid4()
        clinic_id = uuid.uuid4()
        dept_id = uuid.uuid4()

        now = datetime.now(timezone.utc) + timedelta(days=1)
        book_req = AppointmentBookRequest(
            doctor_id=doctor_id,
            clinic_id=clinic_id,
            department_id=dept_id,
            scheduled_start=now,
            scheduled_end=now + timedelta(minutes=15),
            reason="Checkup",
        )

        # First booking succeeds
        app1 = await AppointmentService.book_appointment(session, patient_id, book_req, actor_id=patient_id)
        assert app1.status == AppointmentStatus.CONFIRMED

        # Second booking at exact same slot fails
        with pytest.raises(ConflictException) as exc_info:
            await AppointmentService.book_appointment(session, patient_id, book_req, actor_id=patient_id)
        assert exc_info.value.code == "SLOT_DOUBLE_BOOKED"

    await engine.dispose()


@pytest.mark.asyncio
async def test_queue_service_token_generation_and_calling():
    """Verify sequential daily token generation and queue calling."""
    engine = create_async_engine("sqlite+aiosqlite:///:memory:", echo=False)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    async_session = async_sessionmaker(engine, expire_on_commit=False)

    async with async_session() as session:
        clinic_id = uuid.uuid4()
        dept_id = uuid.uuid4()
        doctor_id = uuid.uuid4()
        patient1_id = uuid.uuid4()
        patient2_id = uuid.uuid4()

        # Token 1
        t1_req = TokenGenerateRequest(
            clinic_id=clinic_id, department_id=dept_id, doctor_id=doctor_id, patient_id=patient1_id, priority=QueuePriority.NORMAL
        )
        entry1 = await QueueService.generate_token(session, t1_req, actor_id=patient1_id)
        assert entry1.token_number == 1

        # Token 2
        t2_req = TokenGenerateRequest(
            clinic_id=clinic_id, department_id=dept_id, doctor_id=doctor_id, patient_id=patient2_id, priority=QueuePriority.NORMAL
        )
        entry2 = await QueueService.generate_token(session, t2_req, actor_id=patient2_id)
        assert entry2.token_number == 2

        # Call next patient -> must call token 1 first
        called = await QueueService.call_next_patient(session, clinic_id, dept_id, doctor_id, actor_id=doctor_id)
        assert called.id == entry1.id
        assert called.status == QueueStatus.CALLED

    await engine.dispose()
