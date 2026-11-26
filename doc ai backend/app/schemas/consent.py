from datetime import datetime
import uuid
from typing import Optional
from pydantic import BaseModel, Field, ConfigDict
from app.models.enums import ConsentScope, ConsentStatus


class ConsentRequestCreate(BaseModel):
    patient_id: uuid.UUID
    data_scope: ConsentScope
    reason: Optional[str] = Field(None, max_length=500)


class ConsentGrantRequest(BaseModel):
    duration_days: int = Field(7, gt=0, le=365)


class ConsentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    patient_id: uuid.UUID
    requester_user_id: uuid.UUID
    data_scope: ConsentScope
    status: ConsentStatus
    granted_at: Optional[datetime]
    expires_at: Optional[datetime]
    revoked_at: Optional[datetime]
    created_at: datetime
