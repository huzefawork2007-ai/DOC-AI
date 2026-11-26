import pytest
import pytest_asyncio
from datetime import datetime, timezone, timedelta
from httpx import AsyncClient, ASGITransport
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker
from sqlalchemy.pool import StaticPool

from app.main import app
from app.core.database import Base, get_db


@pytest_asyncio.fixture
async def workflow_client():
    engine = create_async_engine(
        "sqlite+aiosqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
        echo=False,
    )
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    async_session = async_sessionmaker(engine, expire_on_commit=False)

    async def override_get_db():
        async with async_session() as session:
            try:
                yield session
                await session.commit()
            except Exception:
                await session.rollback()
                raise

    app.dependency_overrides[get_db] = override_get_db

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        yield client

    app.dependency_overrides.clear()
    await engine.dispose()


@pytest.mark.asyncio
async def test_complete_clinic_end_to_end_workflow(workflow_client: AsyncClient):
    """End-to-end operational journey: Admin Setup -> Patient Booking -> Queue Token -> Call Patient -> Consultation -> Encounter -> Prescription -> Audit Log."""
    # 1. Admin Registration & Login
    admin_reg = await workflow_client.post("/api/v1/auth/register", json={"email": "admin@clinic.com", "password": "AdminPassword123!", "full_name": "System Admin", "role": "ADMIN"})
    assert admin_reg.status_code == 201
    admin_id = admin_reg.json()["id"]

    admin_login = await workflow_client.post("/api/v1/auth/login", json={"email": "admin@clinic.com", "password": "AdminPassword123!"})
    admin_token = admin_login.json()["access_token"]
    admin_headers = {"Authorization": f"Bearer {admin_token}"}

    # 2. Admin Creates Clinic & Department
    clinic_resp = await workflow_client.post("/api/v1/clinics/", json={"name": "Apollo Clinic", "address": "100 Health Ave", "phone": "555-9000"}, headers=admin_headers)
    assert clinic_resp.status_code == 201
    clinic_id = clinic_resp.json()["id"]

    dept_resp = await workflow_client.post("/api/v1/clinics/departments", json={"clinic_id": clinic_id, "name": "General Medicine", "code": "GEN"}, headers=admin_headers)
    assert dept_resp.status_code == 201
    dept_id = dept_resp.json()["id"]

    # 3. Admin Registers Doctor User & Doctor Profile
    doc_user = await workflow_client.post("/api/v1/auth/register", json={"email": "dr.house@clinic.com", "password": "HousePassword123!", "full_name": "Dr. Gregory House", "role": "DOCTOR"})
    assert doc_user.status_code == 201
    doc_user_id = doc_user.json()["id"]

    doc_profile = await workflow_client.post("/api/v1/doctors/", json={
        "user_id": doc_user_id,
        "clinic_id": clinic_id,
        "department_id": dept_id,
        "full_name": "Dr. Gregory House",
        "license_number": "MED-12345",
        "specialization": "Internal Medicine",
        "consultation_fee": 500
    }, headers=admin_headers)
    assert doc_profile.status_code == 201
    doctor_id = doc_profile.json()["id"]

    # Doctor Login
    doc_login = await workflow_client.post("/api/v1/auth/login", json={"email": "dr.house@clinic.com", "password": "HousePassword123!"})
    doc_token = doc_login.json()["access_token"]
    doc_headers = {"Authorization": f"Bearer {doc_token}"}

    # 4. Patient Registers & Logs In
    pat_reg = await workflow_client.post("/api/v1/auth/register", json={"email": "patient.john@gmail.com", "password": "PatientPassword123!", "full_name": "John Smith", "role": "PATIENT"})
    assert pat_reg.status_code == 201

    pat_login = await workflow_client.post("/api/v1/auth/login", json={"email": "patient.john@gmail.com", "password": "PatientPassword123!"})
    pat_token = pat_login.json()["access_token"]
    pat_headers = {"Authorization": f"Bearer {pat_token}"}

    # Fetch patient profile
    pat_me = await workflow_client.get("/api/v1/patients/me", headers=pat_headers)
    assert pat_me.status_code == 200
    patient_id = pat_me.json()["id"]

    # 5. Patient Books Appointment
    start_time = datetime.now(timezone.utc) + timedelta(days=1)
    end_time = start_time + timedelta(minutes=15)
    book_resp = await workflow_client.post("/api/v1/appointments/book", json={
        "doctor_id": doctor_id,
        "clinic_id": clinic_id,
        "department_id": dept_id,
        "scheduled_start": start_time.isoformat(),
        "scheduled_end": end_time.isoformat(),
        "reason": "Fever and cough"
    }, headers=pat_headers)
    assert book_resp.status_code == 201
    appointment_id = book_resp.json()["id"]

    # 6. Check-In & Queue Token Verification
    checkin_resp = await workflow_client.post(f"/api/v1/appointments/{appointment_id}/check-in", headers=doc_headers)
    assert checkin_resp.status_code == 200
    queue_entry_id = checkin_resp.json()["id"]
    assert checkin_resp.json()["token_number"] >= 1

    # 7. Doctor Calls Next Patient
    call_resp = await workflow_client.post("/api/v1/queues/call-next", json={
        "clinic_id": clinic_id,
        "department_id": dept_id,
        "doctor_id": doctor_id
    }, headers=doc_headers)
    assert call_resp.status_code == 200
    assert call_resp.json()["status"] == "CALLED"

    # 8. Doctor Starts Consultation
    start_consult = await workflow_client.post(f"/api/v1/queues/{queue_entry_id}/start-consultation", headers=doc_headers)
    assert start_consult.status_code == 200
    assert start_consult.json()["status"] == "IN_CONSULTATION"

    # 9. Doctor Records Clinical Encounter
    enc_resp = await workflow_client.post("/api/v1/encounters/", json={
        "patient_id": patient_id,
        "doctor_id": doctor_id,
        "appointment_id": appointment_id,
        "chief_complaint": "Persistent cough for 3 days",
        "vitals": {"temperature_f": 101.2, "bp": "120/80"},
        "observations": "Mild throat congestion",
        "assessment": "Viral Upper Respiratory Infection",
        "treatment_plan": "Rest, hydration, and fever reduction."
    }, headers=doc_headers)
    assert enc_resp.status_code == 201
    encounter_id = enc_resp.json()["id"]

    # 10. Doctor Creates Structured Prescription
    rx_resp = await workflow_client.post("/api/v1/prescriptions/", json={
        "encounter_id": encounter_id,
        "patient_id": patient_id,
        "doctor_id": doctor_id,
        "general_instructions": "Drink plenty of water and rest.",
        "items": [
            {
                "medication_name": "Paracetamol",
                "dosage": "500mg",
                "route": "ORAL",
                "frequency": "Three times daily after meals",
                "duration_days": 5,
                "instructions": "Take for fever"
            }
        ]
    }, headers=doc_headers)
    assert rx_resp.status_code == 201
    assert len(rx_resp.json()["items"]) == 1

    # 11. Doctor Completes Consultation
    complete_resp = await workflow_client.post(f"/api/v1/queues/{queue_entry_id}/complete", headers=doc_headers)
    assert complete_resp.status_code == 200
    assert complete_resp.json()["status"] == "COMPLETED"

    # 12. Admin Inspects Audit Logs
    audit_resp = await workflow_client.get("/api/v1/admin/audit-logs", headers=admin_headers)
    assert audit_resp.status_code == 200
    audit_logs = audit_resp.json()
    assert len(audit_logs) > 0
