from datetime import time
import uuid
from typing import Optional, List
from sqlalchemy import String, Boolean, Integer, Time, ForeignKey, CheckConstraint, UniqueConstraint
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base


class Clinic(Base):
    __tablename__ = "clinics"

    name: Mapped[str] = mapped_column(String(255), nullable=False)
    address: Mapped[str] = mapped_column(String(500), nullable=False)
    phone: Mapped[str] = mapped_column(String(50), nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    # Relationships
    departments: Mapped[List["Department"]] = relationship("Department", back_populates="clinic")
    doctors: Mapped[List["Doctor"]] = relationship("Doctor", back_populates="clinic")
    staff_members: Mapped[List["Staff"]] = relationship("Staff", back_populates="clinic")


class Department(Base):
    __tablename__ = "departments"

    clinic_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("clinics.id", ondelete="RESTRICT"), nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    code: Mapped[str] = mapped_column(String(50), nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    clinic: Mapped["Clinic"] = relationship("Clinic", back_populates="departments")
    doctors: Mapped[List["Doctor"]] = relationship("Doctor", back_populates="department")
    staff_members: Mapped[List["Staff"]] = relationship("Staff", back_populates="department")

    __table_args__ = (
        UniqueConstraint("clinic_id", "code", name="uq_clinic_department_code"),
    )


class Doctor(Base):
    __tablename__ = "doctors"

    user_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="RESTRICT"), unique=True, nullable=False, index=True)
    clinic_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("clinics.id", ondelete="RESTRICT"), nullable=False, index=True)
    department_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("departments.id", ondelete="RESTRICT"), nullable=False, index=True)
    
    full_name: Mapped[str] = mapped_column(String(255), nullable=False)
    license_number: Mapped[str] = mapped_column(String(100), unique=True, nullable=False)
    specialization: Mapped[str] = mapped_column(String(255), nullable=False)
    consultation_fee: Mapped[int] = mapped_column(Integer, default=0, nullable=False)

    user: Mapped["User"] = relationship("User", back_populates="doctor_profile")
    clinic: Mapped["Clinic"] = relationship("Clinic", back_populates="doctors")
    department: Mapped["Department"] = relationship("Department", back_populates="doctors")
    availabilities: Mapped[List["DoctorAvailability"]] = relationship("DoctorAvailability", back_populates="doctor")


class Staff(Base):
    __tablename__ = "staff_members"

    user_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="RESTRICT"), unique=True, nullable=False, index=True)
    clinic_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("clinics.id", ondelete="RESTRICT"), nullable=False, index=True)
    department_id: Mapped[Optional[uuid.UUID]] = mapped_column(UUID(as_uuid=True), ForeignKey("departments.id", ondelete="RESTRICT"), nullable=True, index=True)
    
    full_name: Mapped[str] = mapped_column(String(255), nullable=False)
    employee_id: Mapped[str] = mapped_column(String(100), unique=True, nullable=False)

    user: Mapped["User"] = relationship("User", back_populates="staff_profile")
    clinic: Mapped["Clinic"] = relationship("Clinic", back_populates="staff_members")
    department: Mapped[Optional["Department"]] = relationship("Department", back_populates="staff_members")


class DoctorAvailability(Base):
    __tablename__ = "doctor_availabilities"

    doctor_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("doctors.id", ondelete="RESTRICT"), nullable=False, index=True)
    clinic_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("clinics.id", ondelete="RESTRICT"), nullable=False, index=True)
    
    day_of_week: Mapped[int] = mapped_column(Integer, nullable=False)  # 0=Monday, 6=Sunday
    start_time: Mapped[time] = mapped_column(Time, nullable=False)
    end_time: Mapped[time] = mapped_column(Time, nullable=False)
    slot_duration_minutes: Mapped[int] = mapped_column(Integer, default=15, nullable=False)

    doctor: Mapped["Doctor"] = relationship("Doctor", back_populates="availabilities")

    __table_args__ = (
        CheckConstraint("day_of_week >= 0 AND day_of_week <= 6", name="chk_day_of_week_range"),
        CheckConstraint("slot_duration_minutes > 0", name="chk_slot_duration_positive"),
    )
