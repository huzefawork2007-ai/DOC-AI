from datetime import datetime
import uuid
from typing import Optional
from pydantic import BaseModel, Field, ConfigDict
from app.models.enums import AppointmentStatus


class AppointmentBookRequest(BaseModel):
    doctor_id: uuid.UUID
    clinic_id: uuid.UUID
    department_id: uuid.UUID
    scheduled_start: datetime
    scheduled_end: datetime
    reason: Optional[str] = Field(None, max_length=500)


class AppointmentRescheduleRequest(BaseModel):
    new_scheduled_start: datetime
    new_scheduled_end: datetime


class AppointmentCancelRequest(BaseModel):
    cancellation_reason: str = Field(..., min_length=3, max_length=500)


class AppointmentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    patient_id: uuid.UUID
    doctor_id: uuid.UUID
    clinic_id: uuid.UUID
    department_id: uuid.UUID
    scheduled_start: datetime
    scheduled_end: datetime
    status: AppointmentStatus
    booking_source: str
    reason: Optional[str]
    cancellation_reason: Optional[str]
    created_at: datetime
