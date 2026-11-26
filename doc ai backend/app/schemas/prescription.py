from datetime import datetime
import uuid
from typing import Optional, List
from pydantic import BaseModel, Field, ConfigDict


class PrescriptionItemCreate(BaseModel):
    medication_name: str = Field(..., min_length=2, max_length=255)
    dosage: str = Field(..., min_length=1, max_length=100)
    route: str = Field("ORAL", max_length=50)
    frequency: str = Field(..., min_length=1, max_length=100)
    duration_days: int = Field(..., gt=0)
    instructions: Optional[str] = None


class PrescriptionCreate(BaseModel):
    encounter_id: uuid.UUID
    patient_id: uuid.UUID
    doctor_id: uuid.UUID
    general_instructions: Optional[str] = None
    items: List[PrescriptionItemCreate] = Field(..., min_length=1)


class PrescriptionItemResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    prescription_id: uuid.UUID
    medication_name: str
    dosage: str
    route: str
    frequency: str
    duration_days: int
    instructions: Optional[str]


class PrescriptionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    encounter_id: uuid.UUID
    patient_id: uuid.UUID
    doctor_id: uuid.UUID
    general_instructions: Optional[str]
    created_at: datetime
    items: List[PrescriptionItemResponse] = []
