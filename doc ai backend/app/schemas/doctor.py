from datetime import time, datetime
import uuid
from typing import Optional, List
from pydantic import BaseModel, Field, ConfigDict


class ClinicCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=255)
    address: str = Field(..., max_length=500)
    phone: str = Field(..., max_length=50)


class ClinicResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    address: str
    phone: str
    is_active: bool
    created_at: datetime


class DepartmentCreate(BaseModel):
    clinic_id: uuid.UUID
    name: str = Field(..., min_length=2, max_length=255)
    code: str = Field(..., min_length=2, max_length=50)


class DepartmentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    clinic_id: uuid.UUID
    name: str
    code: str
    is_active: bool
    created_at: datetime


class DoctorCreate(BaseModel):
    user_id: Optional[uuid.UUID] = None
    email: Optional[str] = None
    password: Optional[str] = None
    clinic_id: uuid.UUID
    department_id: uuid.UUID
    full_name: str = Field(..., min_length=2, max_length=255)
    license_number: str = Field(..., min_length=3, max_length=100)
    specialization: str = Field(..., min_length=2, max_length=255)
    consultation_fee: int = Field(0, ge=0)


class DoctorResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    user_id: uuid.UUID
    clinic_id: uuid.UUID
    department_id: uuid.UUID
    full_name: str
    license_number: str
    specialization: str
    consultation_fee: int
    created_at: datetime


class StaffCreate(BaseModel):
    user_id: uuid.UUID
    clinic_id: uuid.UUID
    department_id: Optional[uuid.UUID] = None
    full_name: str = Field(..., min_length=2, max_length=255)
    employee_id: str = Field(..., min_length=2, max_length=100)


class StaffResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    user_id: uuid.UUID
    clinic_id: uuid.UUID
    department_id: Optional[uuid.UUID]
    full_name: str
    employee_id: str
    created_at: datetime


class DoctorAvailabilityCreate(BaseModel):
    doctor_id: uuid.UUID
    clinic_id: uuid.UUID
    day_of_week: int = Field(..., ge=0, le=6)
    start_time: time
    end_time: time
    slot_duration_minutes: int = Field(15, gt=0)


class DoctorAvailabilityResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    doctor_id: uuid.UUID
    clinic_id: uuid.UUID
    day_of_week: int
    start_time: time
    end_time: time
    slot_duration_minutes: int
