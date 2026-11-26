from datetime import datetime
import uuid
from typing import Optional
from sqlalchemy import DateTime, ForeignKey, Enum as SQLEnum
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base
from app.models.enums import ConsentScope, ConsentStatus


class ConsentRecord(Base):
    """Patient data access consent record."""

    __tablename__ = "consent_records"

    patient_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("patients.id", ondelete="RESTRICT"), nullable=False, index=True)
    requester_user_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="RESTRICT"), nullable=False, index=True)
    
    data_scope: Mapped[ConsentScope] = mapped_column(SQLEnum(ConsentScope), nullable=False)
    status: Mapped[ConsentStatus] = mapped_column(SQLEnum(ConsentStatus), default=ConsentStatus.PENDING, nullable=False, index=True)
    
    granted_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    expires_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    revoked_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    patient: Mapped["Patient"] = relationship("Patient", back_populates="consent_records")
    requester: Mapped["User"] = relationship("User")
