from datetime import date, datetime
import uuid
from typing import Optional, List
from pydantic import BaseModel, Field, ConfigDict
from app.models.enums import QueuePriority, QueueStatus


class TokenGenerateRequest(BaseModel):
    clinic_id: uuid.UUID
    department_id: uuid.UUID
    doctor_id: uuid.UUID
    patient_id: uuid.UUID
    appointment_id: Optional[uuid.UUID] = None
    priority: QueuePriority = QueuePriority.NORMAL


class WalkInTokenGenerateRequest(BaseModel):
    clinic_id: uuid.UUID
    department_id: uuid.UUID
    doctor_id: uuid.UUID
    patient_full_name: str = Field(..., min_length=2, max_length=255)
    patient_phone: str = Field(..., min_length=5, max_length=50)
    concern: Optional[str] = None
    details: Optional[str] = None
    priority: QueuePriority = QueuePriority.NORMAL



class QueueCallNextRequest(BaseModel):
    clinic_id: uuid.UUID
    department_id: uuid.UUID
    doctor_id: uuid.UUID


class QueueStateTransitionRequest(BaseModel):
    status: QueueStatus
    cancellation_reason: Optional[str] = None


class QueueEntryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    clinic_id: uuid.UUID
    department_id: uuid.UUID
    doctor_id: uuid.UUID
    patient_id: uuid.UUID
    appointment_id: Optional[uuid.UUID]
    queue_date: date
    token_number: int
    priority: QueuePriority
    status: QueueStatus
    checkin_at: datetime
    called_at: Optional[datetime]
    consultation_start_at: Optional[datetime]
    consultation_end_at: Optional[datetime]


class LiveQueueSummary(BaseModel):
    clinic_id: uuid.UUID
    doctor_id: uuid.UUID
    queue_date: date
    total_waiting: int
    currently_called: Optional[QueueEntryResponse] = None
    currently_in_consultation: Optional[QueueEntryResponse] = None
    average_wait_minutes: float
    entries: List[QueueEntryResponse] = []


class PatientActiveTokenResponse(BaseModel):
    appointment_id: Optional[uuid.UUID] = None
    appointment_status: Optional[str] = None
    doctor_id: uuid.UUID
    doctor_name: str
    clinic_id: uuid.UUID
    clinic_name: str
    department_id: uuid.UUID
    department_name: str
    specialization: Optional[str] = None
    scheduled_start: Optional[datetime] = None
    token_number: Optional[int] = None
    queue_status: Optional[str] = None
    priority: Optional[str] = None
    checkin_at: Optional[datetime] = None
    called_at: Optional[datetime] = None
    consultation_start_at: Optional[datetime] = None
    consultation_end_at: Optional[datetime] = None
    patients_ahead: int = 0

