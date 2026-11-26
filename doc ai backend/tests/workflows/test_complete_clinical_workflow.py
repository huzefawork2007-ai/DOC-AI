import pytest
import pytest_asyncio
import uuid
from datetime import datetime, timezone, timedelta
from httpx import AsyncClient, ASGITransport
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker
from sqlalchemy.pool import StaticPool

from app.main import app
from app.core.database import Base, get_db
from app.models.enums import AppointmentStatus, QueueStatus, QueuePriority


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
async def test_complete_realtime_clinical_workflow(workflow_client: AsyncClient):
    """
    Test Complete Real-Time Clinical Workflow:
    Patient Books Appointment -> Staff Check-in -> Token Generated ->
    Doctor Calls -> Doctor Starts Consultation -> SOAP Encounter & Prescription Saved ->
    Consultation Completed -> Patient Accesses Medical Records.
    """
    # 1. Register & Authenticate Admin, Staff, Doctor, Patient
    admin_reg = await workflow_client.post("/api/v1/auth/register", json={"email": "admin.flow@test.com", "password": "Password123!", "role": "ADMIN", "full_name": "Admin Flow"})
    assert admin_reg.status_code == 201
    admin_login = (await workflow_client.post("/api/v1/auth/login", json={"email": "admin.flow@test.com", "password": "Password123!"})).json()
    admin_h = {"Authorization": f"Bearer {admin_login['access_token']}"}

    staff_reg = await workflow_client.post("/api/v1/auth/register", json={"email": "staff.flow@test.com", "password": "Password123!", "role": "STAFF", "full_name": "Staff Flow"})
    assert staff_reg.status_code == 201
    staff_login = (await workflow_client.post("/api/v1/auth/login", json={"email": "staff.flow@test.com", "password": "Password123!"})).json()
    staff_h = {"Authorization": f"Bearer {staff_login['access_token']}"}

    doc_reg = await workflow_client.post("/api/v1/auth/register", json={"email": "doc.flow@test.com", "password": "Password123!", "role": "DOCTOR", "full_name": "Doc Flow"})
    assert doc_reg.status_code == 201
    doc_login = (await workflow_client.post("/api/v1/auth/login", json={"email": "doc.flow@test.com", "password": "Password123!"})).json()
    doc_h = {"Authorization": f"Bearer {doc_login['access_token']}"}

    pat_reg = await workflow_client.post("/api/v1/auth/register", json={"email": "pat.flow@test.com", "password": "Password123!", "role": "PATIENT", "full_name": "Pat Flow"})
    assert pat_reg.status_code == 201
    pat_login = (await workflow_client.post("/api/v1/auth/login", json={"email": "pat.flow@test.com", "password": "Password123!"})).json()
    pat_h = {"Authorization": f"Bearer {pat_login['access_token']}"}

    pat_me = await workflow_client.get("/api/v1/patients/me", headers=pat_h)
    assert pat_me.status_code == 200
    patient_id = pat_me.json()["id"]

    # Create Clinic, Department, and Doctor Profile
    clinic_res = await workflow_client.post("/api/v1/clinics/", json={"name": "Flow Clinic", "address": "123 Flow St", "phone": "555-0100"}, headers=admin_h)
    assert clinic_res.status_code == 201
    clinic_id = clinic_res.json()["id"]

    dept_res = await workflow_client.post("/api/v1/clinics/departments", json={"clinic_id": clinic_id, "name": "General Flow", "code": "GEN-FLOW"}, headers=admin_h)
    assert dept_res.status_code == 201
    dept_id = dept_res.json()["id"]

    doc_profile_res = await workflow_client.post("/api/v1/doctors/", json={
        "user_id": doc_reg.json()["id"],
        "clinic_id": clinic_id,
        "department_id": dept_id,
        "full_name": "Dr. Flow Physician",
        "license_number": "LIC-FLOW-101",
        "specialization": "Internal Medicine",
        "consultation_fee": 150
    }, headers=admin_h)
    assert doc_profile_res.status_code == 201
    doctor_id = doc_profile_res.json()["id"]

    # 2. Patient Books Appointment
    start_time = datetime.now(timezone.utc) + timedelta(hours=2)
    end_time = start_time + timedelta(minutes=15)

    book_res = await workflow_client.post("/api/v1/appointments/book", json={
        "doctor_id": doctor_id,
        "clinic_id": clinic_id,
        "department_id": dept_id,
        "scheduled_start": start_time.isoformat(),
        "scheduled_end": end_time.isoformat(),
        "reason": "Automated clinical integration test"
    }, headers=pat_h)
    assert book_res.status_code == 201
    appointment_id = book_res.json()["id"]

    # 3. Verify Patient immediately receives token upon booking
    pat_token_pre = (await workflow_client.get("/api/v1/queues/my-active-token", headers=pat_h)).json()
    assert pat_token_pre["token_number"] is not None
    token_number = pat_token_pre["token_number"]
    assert token_number > 0

    # Verify Patient cannot access operational queue console (RBAC)
    assert (await workflow_client.get(f"/api/v1/queues/live/{clinic_id}/{doctor_id}", headers=pat_h)).status_code == 403

    # 4. Staff Views & Checks In Patient Arrival
    checkin_res = await workflow_client.post(f"/api/v1/appointments/{appointment_id}/check-in?priority=NORMAL", headers=staff_h)
    assert checkin_res.status_code == 200
    queue_entry = checkin_res.json()
    entry_id = queue_entry["id"]
    assert queue_entry["token_number"] == token_number
    assert queue_entry["status"] in ["WAITING", "CHECKED_IN"]

    # Duplicate check-in check
    dup_res = await workflow_client.post(f"/api/v1/appointments/{appointment_id}/check-in?priority=NORMAL", headers=staff_h)
    assert dup_res.status_code == 200
    assert dup_res.json()["token_number"] == token_number

    # 5. Patient Live Status Updated
    pat_token_post = (await workflow_client.get("/api/v1/queues/my-active-token", headers=pat_h)).json()
    assert pat_token_post["token_number"] == token_number
    assert pat_token_post["queue_status"] in ["WAITING", "CHECKED_IN"]

    # 6. Doctor Calls Patient
    call_res = await workflow_client.post("/api/v1/queues/call-next", json={
        "clinic_id": clinic_id,
        "department_id": dept_id,
        "doctor_id": doctor_id
    }, headers=doc_h)
    assert call_res.status_code == 200
    assert call_res.json()["status"] == "CALLED"

    pat_called = (await workflow_client.get("/api/v1/queues/my-active-token", headers=pat_h)).json()
    assert pat_called["queue_status"] == "CALLED"

    # 7. Doctor Starts Consultation
    start_res = await workflow_client.post(f"/api/v1/queues/{entry_id}/start-consultation", headers=doc_h)
    assert start_res.status_code == 200
    assert start_res.json()["status"] == "IN_CONSULTATION"

    pat_consulting = (await workflow_client.get("/api/v1/queues/my-active-token", headers=pat_h)).json()
    assert pat_consulting["queue_status"] == "IN_CONSULTATION"

    # 8. Doctor Records SOAP Encounter & Prescription
    enc_res = await workflow_client.post("/api/v1/encounters/", json={
        "patient_id": patient_id,
        "doctor_id": doctor_id,
        "appointment_id": appointment_id,
        "chief_complaint": "General health screening",
        "vitals": {"bp": "120/80", "heart_rate": "72 bpm", "spo2": "99%", "temperature": "98.4 F"},
        "observations": "Normal physical examination.",
        "assessment": "Healthy (Z00.00)",
        "treatment_plan": "Annual review."
    }, headers=doc_h)
    assert enc_res.status_code == 201
    encounter_id = enc_res.json()["id"]

    rx_res = await workflow_client.post("/api/v1/prescriptions/", json={
        "encounter_id": encounter_id,
        "patient_id": patient_id,
        "doctor_id": doctor_id,
        "general_instructions": "Multivitamin daily.",
        "items": [
            {"medication_name": "Multivitamin A-Z", "dosage": "1 tablet", "route": "ORAL", "frequency": "Once daily", "duration_days": 30}
        ]
    }, headers=doc_h)
    assert rx_res.status_code == 201
    prescription_id = rx_res.json()["id"]

    # 9. Doctor Completes Consultation
    complete_res = await workflow_client.post(f"/api/v1/queues/{entry_id}/complete", headers=doc_h)
    assert complete_res.status_code == 200
    assert complete_res.json()["status"] == "COMPLETED"

    # 10. Patient Accesses Medical Records
    records = (await workflow_client.get(f"/api/v1/encounters/patient/{patient_id}", headers=pat_h)).json()
    assert any(r["id"] == encounter_id for r in records)

    rx_record = (await workflow_client.get(f"/api/v1/prescriptions/{prescription_id}", headers=pat_h)).json()
    assert rx_record["id"] == prescription_id
