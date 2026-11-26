from datetime import date, datetime
import uuid
from typing import Optional, List
from pydantic import BaseModel, Field, ConfigDict


class PatientCreate(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=255)
    dob: date
    gender: str = Field(..., max_length=20)
    phone: str = Field(..., max_length=50)
    blood_group: Optional[str] = Field(None, max_length=10)
    emergency_contact_name: Optional[str] = Field(None, max_length=255)
    emergency_contact_phone: Optional[str] = Field(None, max_length=50)


class PatientUpdate(BaseModel):
    full_name: Optional[str] = Field(None, min_length=2, max_length=255)
    phone: Optional[str] = Field(None, max_length=50)
    blood_group: Optional[str] = Field(None, max_length=10)
    emergency_contact_name: Optional[str] = Field(None, max_length=255)
    emergency_contact_phone: Optional[str] = Field(None, max_length=50)


class PatientReportedHistoryCreate(BaseModel):
    reported_condition: Optional[str] = Field(None, max_length=500)
    reported_allergies: Optional[str] = Field(None, max_length=500)
    reported_medications: Optional[str] = Field(None, max_length=500)


class PatientReportedHistoryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    patient_id: uuid.UUID
    reported_condition: Optional[str]
    reported_allergies: Optional[str]
    reported_medications: Optional[str]
    is_verified: bool
    verified_by_doctor_id: Optional[uuid.UUID]
    created_at: datetime


class PatientResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    user_id: uuid.UUID
    full_name: str
    dob: date
    gender: str
    phone: str
    blood_group: Optional[str]
    emergency_contact_name: Optional[str]
    emergency_contact_phone: Optional[str]
    reported_histories: List[PatientReportedHistoryResponse] = []
    created_at: datetime
