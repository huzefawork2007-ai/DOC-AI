import pytest
import pytest_asyncio
from datetime import datetime, timezone, timedelta
from httpx import AsyncClient, ASGITransport
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker
from sqlalchemy.pool import StaticPool

from app.main import app
from app.core.database import Base, get_db


@pytest_asyncio.fixture
async def contract_client():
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
async def test_patient_full_frontend_contract_journey(contract_client: AsyncClient):
    """Test full Patient user flow matching frontend data contract."""
    # 1. Register Patient
    p_reg = await contract_client.post("/api/v1/auth/register", json={
        "email": "frontend_patient@gmail.com",
        "password": "Password123!",
        "full_name": "Alice Frontend",
        "role": "PATIENT"
    })
    assert p_reg.status_code == 201
    assert p_reg.json()["email"] == "frontend_patient@gmail.com"

    # 2. Login
    p_login = await contract_client.post("/api/v1/auth/login", json={
        "email": "frontend_patient@gmail.com",
        "password": "Password123!"
    })
    assert p_login.status_code == 200
    p_token = p_login.json()["access_token"]
    headers = {"Authorization": f"Bearer {p_token}"}

    # 3. View Profile
    p_me = await contract_client.get("/api/v1/patients/me", headers=headers)
    assert p_me.status_code == 200
    patient_id = p_me.json()["id"]

    # 4. Request Upload Pre-signed URL
    up_req = await contract_client.post("/api/v1/documents/upload-url", json={
        "patient_id": patient_id,
        "file_name": "blood_report.pdf",
        "file_size": 10240,
        "mime_type": "application/pdf",
        "document_type": "LAB_REPORT",
        "checksum_sha256": "a665a45920422f9d417e4867efdc4fb8a04a1f3fff1fa07e998e86f7f7a27ae3"
    }, headers=headers)
    assert up_req.status_code == 201
    upload_data = up_req.json()
    assert "upload_url" in upload_data
    assert upload_data["storage_key"].endswith("blood_report.pdf")


@pytest.mark.asyncio
async def test_doctor_full_frontend_contract_journey(contract_client: AsyncClient):
    """Test full Doctor user flow matching frontend data contract."""
    # 1. Admin creates clinic, department, doctor user
    admin_reg = await contract_client.post("/api/v1/auth/register", json={"email": "admin_doc_test@clinic.com", "password": "Password123!", "full_name": "Admin User", "role": "ADMIN"})
    admin_login = await contract_client.post("/api/v1/auth/login", json={"email": "admin_doc_test@clinic.com", "password": "Password123!"})
    admin_headers = {"Authorization": f"Bearer {admin_login.json()['access_token']}"}

    clinic = await contract_client.post("/api/v1/clinics/", json={"name": "Medi Clinic", "address": "123 St", "phone": "555-1111"}, headers=admin_headers)
    clinic_id = clinic.json()["id"]

    dept = await contract_client.post("/api/v1/clinics/departments", json={"clinic_id": clinic_id, "name": "Cardiology", "code": "CARD"}, headers=admin_headers)
    dept_id = dept.json()["id"]

    doc_u = await contract_client.post("/api/v1/auth/register", json={"email": "cardio_doc@clinic.com", "password": "Password123!", "full_name": "Dr. Sarah Heart", "role": "DOCTOR"})
    doc_user_id = doc_u.json()["id"]

    doc_p = await contract_client.post("/api/v1/doctors/", json={
        "user_id": doc_user_id,
        "clinic_id": clinic_id,
        "department_id": dept_id,
        "full_name": "Dr. Sarah Heart",
        "license_number": "MED-CARD-99",
        "specialization": "Cardiology",
        "consultation_fee": 600
    }, headers=admin_headers)
    doctor_id = doc_p.json()["id"]

    # 2. Doctor Login
    doc_login = await contract_client.post("/api/v1/auth/login", json={"email": "cardio_doc@clinic.com", "password": "Password123!"})
    doc_headers = {"Authorization": f"Bearer {doc_login.json()['access_token']}"}

    # 3. Doctor checks today live queue
    queue_summary = await contract_client.get(f"/api/v1/queues/live/{clinic_id}/{doctor_id}", headers=doc_headers)
    assert queue_summary.status_code == 200
    assert queue_summary.json()["total_waiting"] == 0


@pytest.mark.asyncio
async def test_staff_queue_management_frontend_contract(contract_client: AsyncClient):
    """Test Staff queue skip/reinsert journey matching frontend contract."""
    # 1. Admin Setup
    adm = await contract_client.post("/api/v1/auth/register", json={"email": "admin_staff_test@clinic.com", "password": "Password123!", "full_name": "Admin User", "role": "ADMIN"})
    adm_l = await contract_client.post("/api/v1/auth/login", json={"email": "admin_staff_test@clinic.com", "password": "Password123!"})
    adm_headers = {"Authorization": f"Bearer {adm_l.json()['access_token']}"}

    clinic = await contract_client.post("/api/v1/clinics/", json={"name": "Staff Clinic", "address": "456 St", "phone": "555-2222"}, headers=adm_headers)
    dept = await contract_client.post("/api/v1/clinics/departments", json={"clinic_id": clinic.json()["id"], "name": "General", "code": "GEN2"}, headers=adm_headers)

    doc_u = await contract_client.post("/api/v1/auth/register", json={"email": "staff_doc@clinic.com", "password": "Password123!", "full_name": "Dr. Staff Test", "role": "DOCTOR"})
    doc = await contract_client.post("/api/v1/doctors/", json={
        "user_id": doc_u.json()["id"], "clinic_id": clinic.json()["id"], "department_id": dept.json()["id"],
        "full_name": "Dr. Staff Test", "license_number": "MED-ST-1", "specialization": "General", "consultation_fee": 300
    }, headers=adm_headers)

    # Patient setup
    pat_u = await contract_client.post("/api/v1/auth/register", json={"email": "pat_staff_t@gmail.com", "password": "Password123!", "full_name": "Patient Staff T", "role": "PATIENT"})
    pat_login = await contract_client.post("/api/v1/auth/login", json={"email": "pat_staff_t@gmail.com", "password": "Password123!"})
    pat_headers = {"Authorization": f"Bearer {pat_login.json()['access_token']}"}
    pat_me = await contract_client.get("/api/v1/patients/me", headers=pat_headers)

    # Patient Check-In / Token Generation
    token_resp = await contract_client.post("/api/v1/queues/tokens", json={
        "clinic_id": clinic.json()["id"],
        "department_id": dept.json()["id"],
        "doctor_id": doc.json()["id"],
        "patient_id": pat_me.json()["id"],
        "priority": "NORMAL"
    }, headers=pat_headers)
    assert token_resp.status_code == 201
    entry_id = token_resp.json()["id"]

    # Staff Login
    staff_u = await contract_client.post("/api/v1/auth/register", json={"email": "nurse_jane@clinic.com", "password": "Password123!", "full_name": "Nurse Jane", "role": "STAFF"})
    staff_l = await contract_client.post("/api/v1/auth/login", json={"email": "nurse_jane@clinic.com", "password": "Password123!"})
    staff_headers = {"Authorization": f"Bearer {staff_l.json()['access_token']}"}

    # Staff calls next
    call_r = await contract_client.post("/api/v1/queues/call-next", json={
        "clinic_id": clinic.json()["id"], "department_id": dept.json()["id"], "doctor_id": doc.json()["id"]
    }, headers=staff_headers)
    assert call_r.status_code == 200

    # Staff skips patient
    skip_r = await contract_client.post(f"/api/v1/queues/{entry_id}/skip", headers=staff_headers)
    assert skip_r.status_code == 200
    assert skip_r.json()["status"] == "SKIPPED"

    # Staff reinserts late patient
    reinsert_r = await contract_client.post(f"/api/v1/queues/{entry_id}/reinsert", headers=staff_headers)
    assert reinsert_r.status_code == 200
    assert reinsert_r.json()["status"] == "REINSERTED"
