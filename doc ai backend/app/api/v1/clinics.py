import uuid
from typing import List, Optional
from fastapi import APIRouter, Depends, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.dependencies import require_roles
from app.models.clinic import Clinic, Department, Staff
from app.schemas.doctor import (
    ClinicCreate,
    ClinicResponse,
    DepartmentCreate,
    DepartmentResponse,
    StaffCreate,
    StaffResponse,
)
from app.services.audit_service import AuditService

router = APIRouter(prefix="/clinics", tags=["Clinics"])


@router.post("/", response_model=ClinicResponse, status_code=status.HTTP_201_CREATED)
async def create_clinic(
    data: ClinicCreate,
    payload: dict = Depends(require_roles(["ADMIN"])),
    db: AsyncSession = Depends(get_db),
):
    """Admin endpoint to register a new clinic."""
    clinic = Clinic(name=data.name, address=data.address, phone=data.phone, is_active=True)
    db.add(clinic)
    await db.flush()

    actor_id = uuid.UUID(payload["sub"])
    await AuditService.log_event(db, action="CREATE_CLINIC", resource_type="Clinic", resource_id=str(clinic.id), actor_id=actor_id)
    return clinic


@router.get("/", response_model=List[ClinicResponse])
async def list_clinics(db: AsyncSession = Depends(get_db)):
    """Public/Authenticated endpoint to list active clinics."""
    stmt = select(Clinic).where(Clinic.is_active == True)
    result = await db.execute(stmt)
    return list(result.scalars().all())


@router.post("/departments", response_model=DepartmentResponse, status_code=status.HTTP_201_CREATED)
async def create_department(
    data: DepartmentCreate,
    payload: dict = Depends(require_roles(["ADMIN"])),
    db: AsyncSession = Depends(get_db),
):
    """Admin endpoint to add a department to a clinic."""
    dept = Department(clinic_id=data.clinic_id, name=data.name, code=data.code.upper(), is_active=True)
    db.add(dept)
    await db.flush()

    actor_id = uuid.UUID(payload["sub"])
    await AuditService.log_event(db, action="CREATE_DEPARTMENT", resource_type="Department", resource_id=str(dept.id), actor_id=actor_id)
    return dept


@router.get("/departments", response_model=List[DepartmentResponse])
@router.get("/departments/all", response_model=List[DepartmentResponse])
async def list_all_departments(clinic_id: Optional[uuid.UUID] = None, db: AsyncSession = Depends(get_db)):
    """List active departments with optional clinic filtering."""
    stmt = select(Department).where(Department.is_active == True)
    if clinic_id:
        stmt = stmt.where(Department.clinic_id == clinic_id)
    result = await db.execute(stmt)
    return list(result.scalars().all())


@router.get("/{clinic_id}/departments", response_model=List[DepartmentResponse])
async def list_departments_by_clinic(clinic_id: uuid.UUID, db: AsyncSession = Depends(get_db)):
    """List departments belonging to a clinic."""
    stmt = select(Department).where(Department.clinic_id == clinic_id, Department.is_active == True)
    result = await db.execute(stmt)
    return list(result.scalars().all())


@router.post("/staff", response_model=StaffResponse, status_code=status.HTTP_201_CREATED)
async def create_staff_member(
    data: StaffCreate,
    payload: dict = Depends(require_roles(["ADMIN"])),
    db: AsyncSession = Depends(get_db),
):
    """Admin endpoint to assign a staff employee profile."""
    from app.models.clinic import Staff
    staff = Staff(
        user_id=data.user_id,
        clinic_id=data.clinic_id,
        department_id=data.department_id,
        full_name=data.full_name,
        employee_id=data.employee_id,
    )
    db.add(staff)
    await db.flush()

    actor_id = uuid.UUID(payload["sub"])
    await AuditService.log_event(db, action="CREATE_STAFF_PROFILE", resource_type="Staff", resource_id=str(staff.id), actor_id=actor_id)
    return staff


@router.get("/staff", response_model=List[StaffResponse])
async def list_staff_members(
    clinic_id: Optional[uuid.UUID] = None,
    payload: dict = Depends(require_roles(["ADMIN", "STAFF"])),
    db: AsyncSession = Depends(get_db),
):
    """List staff employee profiles."""
    from app.models.clinic import Staff
    stmt = select(Staff)
    if clinic_id:
        stmt = stmt.where(Staff.clinic_id == clinic_id)
    result = await db.execute(stmt)
    return list(result.scalars().all())
