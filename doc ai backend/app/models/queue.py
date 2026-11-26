from datetime import date, datetime, timezone
import uuid
from typing import Optional
from sqlalchemy import Date, DateTime, Integer, ForeignKey, CheckConstraint, UniqueConstraint, Enum as SQLEnum, Index
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base
from app.models.enums import QueuePriority, QueueStatus


class QueueEntry(Base):
    __tablename__ = "queue_entries"

    clinic_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("clinics.id", ondelete="RESTRICT"), nullable=False, index=True)
    department_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("departments.id", ondelete="RESTRICT"), nullable=False, index=True)
    doctor_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("doctors.id", ondelete="RESTRICT"), nullable=False, index=True)
    patient_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("patients.id", ondelete="RESTRICT"), nullable=False, index=True)
    appointment_id: Mapped[Optional[uuid.UUID]] = mapped_column(UUID(as_uuid=True), ForeignKey("appointments.id", ondelete="RESTRICT"), nullable=True, index=True)

    queue_date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    token_number: Mapped[int] = mapped_column(Integer, nullable=False)
    
    priority: Mapped[QueuePriority] = mapped_column(SQLEnum(QueuePriority), default=QueuePriority.NORMAL, nullable=False)
    status: Mapped[QueueStatus] = mapped_column(SQLEnum(QueueStatus), default=QueueStatus.WAITING, nullable=False, index=True)

    checkin_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)
    called_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    consultation_start_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    consultation_end_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    # Relationships
    clinic: Mapped["Clinic"] = relationship("Clinic")
    department: Mapped["Department"] = relationship("Department")
    doctor: Mapped["Doctor"] = relationship("Doctor")
    patient: Mapped["Patient"] = relationship("Patient")
    appointment: Mapped[Optional["Appointment"]] = relationship("Appointment")

    __table_args__ = (
        CheckConstraint("token_number > 0", name="chk_token_number_positive"),
        UniqueConstraint("clinic_id", "department_id", "doctor_id", "queue_date", "token_number", name="uq_doctor_daily_queue_token"),
        Index("idx_live_queue_lookup", "clinic_id", "doctor_id", "queue_date", "status"),
    )
