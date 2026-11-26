from datetime import date, datetime
import uuid
import re
from typing import Annotated, Optional
from pydantic import BaseModel, BeforeValidator, Field, ConfigDict
from app.models.enums import UserRole

EMAIL_REGEX = re.compile(r"^[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+$")


def validate_email_address(v: str) -> str:
    if not isinstance(v, str) or not EMAIL_REGEX.match(v.strip()):
        raise ValueError("value is not a valid email address")
    return v.strip().lower()


NormalizedEmail = Annotated[str, BeforeValidator(validate_email_address)]


class UserRegister(BaseModel):
    email: NormalizedEmail
    password: str = Field(..., min_length=8, max_length=100)
    full_name: str = Field(..., min_length=2, max_length=255)
    phone: Optional[str] = Field(None, max_length=50)
    dob: Optional[date] = None
    gender: Optional[str] = Field(None, max_length=20)
    role: UserRole = UserRole.PATIENT


class UserLogin(BaseModel):
    email: NormalizedEmail
    password: str


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in: int


class RefreshTokenRequest(BaseModel):
    refresh_token: str


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    email: str
    role: UserRole
    is_active: bool
    is_locked: bool
    created_at: datetime
