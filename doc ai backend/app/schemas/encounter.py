from datetime import datetime
import uuid
from typing import Optional, Dict, Any
from pydantic import BaseModel, Field, ConfigDict


class EncounterCreate(BaseModel):
    patient_id: uuid.UUID
    doctor_id: uuid.UUID
    appointment_id: Optional[uuid.UUID] = None
    chief_complaint: str = Field(..., min_length=2)
    vitals: Optional[Dict[str, Any]] = None
    observations: Optional[str] = None
    assessment: Optional[str] = None
    treatment_plan: Optional[str] = None
    followup_notes: Optional[str] = None


class EncounterResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    patient_id: uuid.UUID
    doctor_id: uuid.UUID
    appointment_id: Optional[uuid.UUID]
    chief_complaint: str
    vitals: Optional[Dict[str, Any]]
    observations: Optional[str]
    assessment: Optional[str]
    treatment_plan: Optional[str]
    followup_notes: Optional[str]
    created_at: datetime
