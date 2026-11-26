import uuid
from typing import List, Optional
from fastapi import APIRouter, Depends, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.dependencies import get_token_payload, require_roles
from app.core.exceptions import ResourceNotFoundException, ConflictException, ValidationException
from app.core.security import hash_password
from app.models.user import User
from app.models.clinic import Clinic, Department, Doctor, DoctorAvailability
from app.models.enums import UserRole
from app.schemas.auth import UserResponse
from app.schemas.doctor import DoctorCreate, DoctorResponse, DoctorAvailabilityCreate, DoctorAvailabilityResponse
from app.services.audit_service import AuditService

router = APIRouter(prefix="/doctors", tags=["Doctors"])


@router.post("/", response_model=DoctorResponse, status_code=status.HTTP_201_CREATED)
async def register_doctor_profile(
    data: DoctorCreate,
    payload: dict = Depends(require_roles(["ADMIN"])),
    db: AsyncSession = Depends(get_db),
):
    """Admin endpoint to create a doctor practitioner profile."""
    actor_id = uuid.UUID(payload["sub"])

    # 1. Resolve User
    user = None
    if data.user_id:
        user_stmt = select(User).where(User.id == data.user_id)
        user_res = await db.execute(user_stmt)
        user = user_res.scalar_one_or_none()
        if not user:
            raise ResourceNotFoundException(f"User with ID '{data.user_id}' not found.", code="USER_NOT_FOUND")
        if user.role != UserRole.DOCTOR:
            raise ValidationException("Selected user must have DOCTOR role.", code="INVALID_USER_ROLE")
        if not user.is_active:
            raise ValidationException("User account is inactive.", code="INACTIVE_USER")
    elif data.email:
        clean_email = data.email.strip().lower()
        user_stmt = select(User).where(User.email == clean_email)
        user_res = await db.execute(user_stmt)
        user = user_res.scalar_one_or_none()
        if user:
            if user.role != UserRole.DOCTOR:
                raise ValidationException("Existing user account does not have DOCTOR role.", code="INVALID_USER_ROLE")
            if not user.is_active:
                raise ValidationException("User account is inactive.", code="INACTIVE_USER")
        else:
            # Create new user identity with DOCTOR role
            initial_password = data.password or "Doctor@12345"
            user = User(
                email=clean_email,
                password_hash=hash_password(initial_password),
                role=UserRole.DOCTOR,
                is_active=True,
            )
            db.add(user)
            await db.flush()
            await AuditService.log_event(
                db, action="USER_REGISTERED", resource_type="User", resource_id=str(user.id), actor_id=actor_id
            )
    else:
        raise ValidationException("Either a user_id or email must be provided to create a doctor profile.", code="MISSING_USER_IDENTIFIER")

    # 2. Check if user is already linked to a Doctor profile
    existing_doc_stmt = select(Doctor).where(Doctor.user_id == user.id)
    existing_doc_res = await db.execute(existing_doc_stmt)
    if existing_doc_res.scalar_one_or_none():
        raise ConflictException("A doctor profile is already linked to this user account.", code="DOCTOR_PROFILE_EXISTS")

    # 3. Validate Clinic & Department
    clinic_stmt = select(Clinic).where(Clinic.id == data.clinic_id)
    clinic_res = await db.execute(clinic_stmt)
    clinic = clinic_res.scalar_one_or_none()
    if not clinic or not clinic.is_active:
        raise ResourceNotFoundException(f"Clinic with ID '{data.clinic_id}' not found or is inactive.", code="CLINIC_NOT_FOUND")

    dept_stmt = select(Department).where(Department.id == data.department_id)
    dept_res = await db.execute(dept_stmt)
    dept = dept_res.scalar_one_or_none()
    if not dept or not dept.is_active:
        raise ResourceNotFoundException(f"Department with ID '{data.department_id}' not found or is inactive.", code="DEPARTMENT_NOT_FOUND")
    if dept.clinic_id != data.clinic_id:
        raise ValidationException("Department does not belong to the specified clinic facility.", code="INVALID_DEPARTMENT_CLINIC_RELATION")

    # 4. Validate License Uniqueness
    lic_stmt = select(Doctor).where(Doctor.license_number == data.license_number.strip())
    lic_res = await db.execute(lic_stmt)
    if lic_res.scalar_one_or_none():
        raise ConflictException(f"A doctor profile with license number '{data.license_number}' already exists.", code="LICENSE_EXISTS")

    # 5. Create Doctor Profile
    doctor = Doctor(
        user_id=user.id,
        clinic_id=data.clinic_id,
        department_id=data.department_id,
        full_name=data.full_name.strip(),
        license_number=data.license_number.strip(),
        specialization=data.specialization.strip(),
        consultation_fee=data.consultation_fee,
    )
    db.add(doctor)
    await db.flush()

    await AuditService.log_event(
        db, action="CREATE_DOCTOR_PROFILE", resource_type="Doctor", resource_id=str(doctor.id), actor_id=actor_id
    )
    return doctor


@router.get("/unassigned-users", response_model=List[UserResponse])
async def list_unassigned_doctor_users(
    payload: dict = Depends(require_roles(["ADMIN"])),
    db: AsyncSession = Depends(get_db),
):
    """Admin endpoint to list active DOCTOR users not yet linked to a Doctor profile."""
    stmt = select(User).where(
        User.role == UserRole.DOCTOR,
        User.is_active == True,
        ~User.id.in_(select(Doctor.user_id))
    )
    result = await db.execute(stmt)
    return list(result.scalars().all())


@router.get("/", response_model=List[DoctorResponse])
async def list_doctors(
    clinic_id: Optional[uuid.UUID] = None,
    department_id: Optional[uuid.UUID] = None,
    db: AsyncSession = Depends(get_db),
):
    """List doctor practitioners by clinic or department."""
    stmt = select(Doctor)
    if clinic_id:
        stmt = stmt.where(Doctor.clinic_id == clinic_id)
    if department_id:
        stmt = stmt.where(Doctor.department_id == department_id)
    result = await db.execute(stmt)
    return list(result.scalars().all())


@router.post("/availability", response_model=DoctorAvailabilityResponse, status_code=status.HTTP_201_CREATED)
async def set_doctor_availability(
    data: DoctorAvailabilityCreate,
    payload: dict = Depends(require_roles(["DOCTOR", "STAFF", "ADMIN"])),
    db: AsyncSession = Depends(get_db),
):
    """Configure doctor working availability slots."""
    avail = DoctorAvailability(
        doctor_id=data.doctor_id,
        clinic_id=data.clinic_id,
        day_of_week=data.day_of_week,
        start_time=data.start_time,
        end_time=data.end_time,
        slot_duration_minutes=data.slot_duration_minutes,
    )
    db.add(avail)
    await db.flush()

    actor_id = uuid.UUID(payload["sub"])
    await AuditService.log_event(db, action="SET_DOCTOR_AVAILABILITY", resource_type="DoctorAvailability", resource_id=str(avail.id), actor_id=actor_id)
    return avail


@router.get("/{doctor_id}/availability", response_model=List[DoctorAvailabilityResponse])
async def get_doctor_availability(doctor_id: uuid.UUID, db: AsyncSession = Depends(get_db)):
    """Fetch availability schedules for a doctor."""
    stmt = select(DoctorAvailability).where(DoctorAvailability.doctor_id == doctor_id)
    result = await db.execute(stmt)
    return list(result.scalars().all())


@router.get("/availability/all", response_model=List[DoctorAvailabilityResponse])
async def list_all_availabilities(db: AsyncSession = Depends(get_db)):
    """List all doctor availability records."""
    stmt = select(DoctorAvailability)
    result = await db.execute(stmt)
    return list(result.scalars().all())
