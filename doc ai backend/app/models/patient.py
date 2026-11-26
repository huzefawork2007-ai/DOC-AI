from datetime import date
import uuid
from typing import Optional, List
from sqlalchemy import String, Date, ForeignKey
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base


class Patient(Base):
    __tablename__ = "patients"

    user_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="RESTRICT"), unique=True, nullable=False, index=True)
    
    full_name: Mapped[str] = mapped_column(String(255), nullable=False)
    dob: Mapped[date] = mapped_column(Date, nullable=False)
    gender: Mapped[str] = mapped_column(String(20), nullable=False)
    phone: Mapped[str] = mapped_column(String(50), nullable=False)
    blood_group: Mapped[Optional[str]] = mapped_column(String(10), nullable=True)
    
    emergency_contact_name: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    emergency_contact_phone: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)

    # Relationships
    user: Mapped["User"] = relationship("User", back_populates="patient_profile")
    reported_histories: Mapped[List["PatientReportedHistory"]] = relationship("PatientReportedHistory", back_populates="patient")
    appointments: Mapped[List["Appointment"]] = relationship("Appointment", back_populates="patient")
    encounters: Mapped[List["Encounter"]] = relationship("Encounter", back_populates="patient")
    prescriptions: Mapped[List["Prescription"]] = relationship("Prescription", back_populates="patient")
    medical_documents: Mapped[List["MedicalDocument"]] = relationship("MedicalDocument", back_populates="patient")
    consent_records: Mapped[List["ConsentRecord"]] = relationship("ConsentRecord", back_populates="patient")


class PatientReportedHistory(Base):
    """Patient self-reported medical history (distinguished from clinician-verified facts)."""

    __tablename__ = "patient_reported_histories"

    patient_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("patients.id", ondelete="RESTRICT"), nullable=False, index=True)
    
    reported_condition: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    reported_allergies: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    reported_medications: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    
    is_verified: Mapped[bool] = mapped_column(default=False, nullable=False)
    verified_by_doctor_id: Mapped[Optional[uuid.UUID]] = mapped_column(UUID(as_uuid=True), ForeignKey("doctors.id", ondelete="RESTRICT"), nullable=True)

    patient: Mapped["Patient"] = relationship("Patient", back_populates="reported_histories")
