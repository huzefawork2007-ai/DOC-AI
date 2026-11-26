import pytest
import pytest_asyncio
from datetime import datetime, timezone, timedelta
from httpx import AsyncClient, ASGITransport
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker
from sqlalchemy.pool import StaticPool
import uuid

from app.main import app
from app.core.database import Base, get_db


@pytest_asyncio.fixture
async def idor_client():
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
async def test_queue_token_idor_prevention(idor_client: AsyncClient):
    """VULNERABILITY 1: Verify Patient cannot generate queue tokens for other patients."""
    # 1. Register Admin, Clinic, Department, Doctor
    admin_reg = await idor_client.post("/api/v1/auth/register", json={"email": "admin_idor@clinic.com", "password": "Password123!", "full_name": "Admin", "role": "ADMIN"})
    admin_login = await idor_client.post("/api/v1/auth/login", json={"email": "admin_idor@clinic.com", "password": "Password123!"})
    admin_headers = {"Authorization": f"Bearer {admin_login.json()['access_token']}"}

    clinic_res = await idor_client.post("/api/v1/clinics/", json={"name": "IDOR Clinic", "address": "123 St", "phone": "555-0100"}, headers=admin_headers)
    clinic_id = clinic_res.json()["id"]

    dept_res = await idor_client.post("/api/v1/clinics/departments", json={"clinic_id": clinic_id, "name": "General", "code": "GEN"}, headers=admin_headers)
    dept_id = dept_res.json()["id"]

    doc_u = await idor_client.post("/api/v1/auth/register", json={"email": "doc_idor@clinic.com", "password": "Password123!", "full_name": "Dr. IDOR", "role": "DOCTOR"})
    doc_res = await idor_client.post("/api/v1/doctors/", json={"user_id": doc_u.json()["id"], "clinic_id": clinic_id, "department_id": dept_id, "full_name": "Dr. IDOR", "license_number": "LIC-999", "specialization": "General", "consultation_fee": 100}, headers=admin_headers)
    doctor_id = doc_res.json()["id"]

    doc_login = await idor_client.post("/api/v1/auth/login", json={"email": "doc_idor@clinic.com", "password": "Password123!"})
    doc_headers = {"Authorization": f"Bearer {doc_login.json()['access_token']}"}

    # Staff
    staff_u = await idor_client.post("/api/v1/auth/register", json={"email": "staff_idor@clinic.com", "password": "Password123!", "full_name": "Staff User", "role": "STAFF"})
    staff_login = await idor_client.post("/api/v1/auth/login", json={"email": "staff_idor@clinic.com", "password": "Password123!"})
    staff_headers = {"Authorization": f"Bearer {staff_login.json()['access_token']}"}

    # 2. Register Patient A and Patient B
    pA_u = await idor_client.post("/api/v1/auth/register", json={"email": "patient_a_idor@clinic.com", "password": "Password123!", "full_name": "Patient A", "role": "PATIENT"})
    pA_login = await idor_client.post("/api/v1/auth/login", json={"email": "patient_a_idor@clinic.com", "password": "Password123!"})
    headersA = {"Authorization": f"Bearer {pA_login.json()['access_token']}"}
    pA_me = await idor_client.get("/api/v1/patients/me", headers=headersA)
    patient_a_id = pA_me.json()["id"]

    pB_u = await idor_client.post("/api/v1/auth/register", json={"email": "patient_b_idor@clinic.com", "password": "Password123!", "full_name": "Patient B", "role": "PATIENT"})
    pB_login = await idor_client.post("/api/v1/auth/login", json={"email": "patient_b_idor@clinic.com", "password": "Password123!"})
    headersB = {"Authorization": f"Bearer {pB_login.json()['access_token']}"}
    pB_me = await idor_client.get("/api/v1/patients/me", headers=headersB)
    patient_b_id = pB_me.json()["id"]

    # 3. Patient A generates own token -> ALLOWED
    token_a_resp = await idor_client.post("/api/v1/queues/tokens", json={"clinic_id": clinic_id, "department_id": dept_id, "doctor_id": doctor_id, "patient_id": patient_a_id, "priority": "NORMAL"}, headers=headersA)
    assert token_a_resp.status_code == 201
    assert token_a_resp.json()["patient_id"] == patient_a_id

    # 4. Patient A attempts to generate token using Patient B's ID -> 403 FORBIDDEN
    token_b_impersonate = await idor_client.post("/api/v1/queues/tokens", json={"clinic_id": clinic_id, "department_id": dept_id, "doctor_id": doctor_id, "patient_id": patient_b_id, "priority": "NORMAL"}, headers=headersA)
    assert token_b_impersonate.status_code == 403
    assert token_b_impersonate.json()["error"]["code"] == "PERMISSION_DENIED"

    # 5. Staff creates token for Patient B -> ALLOWED
    staff_token_resp = await idor_client.post("/api/v1/queues/tokens", json={"clinic_id": clinic_id, "department_id": dept_id, "doctor_id": doctor_id, "patient_id": patient_b_id, "priority": "NORMAL"}, headers=staff_headers)
    assert staff_token_resp.status_code == 201

    # 6. Doctor creates token for Patient B -> ALLOWED
    doc_token_resp = await idor_client.post("/api/v1/queues/tokens", json={"clinic_id": clinic_id, "department_id": dept_id, "doctor_id": doctor_id, "patient_id": patient_b_id, "priority": "NORMAL"}, headers=doc_headers)
    assert doc_token_resp.status_code == 201


@pytest.mark.asyncio
async def test_patient_encounter_timeline_idor(idor_client: AsyncClient):
    """VULNERABILITY 2: Verify Patient cannot read another patient's encounter timeline."""
    admin_reg = await idor_client.post("/api/v1/auth/register", json={"email": "admin_enc@clinic.com", "password": "Password123!", "full_name": "Admin", "role": "ADMIN"})
    admin_login = await idor_client.post("/api/v1/auth/login", json={"email": "admin_enc@clinic.com", "password": "Password123!"})
    admin_headers = {"Authorization": f"Bearer {admin_login.json()['access_token']}"}

    clinic_res = await idor_client.post("/api/v1/clinics/", json={"name": "Enc Clinic", "address": "123 St", "phone": "555-0100"}, headers=admin_headers)
    clinic_id = clinic_res.json()["id"]
    dept_res = await idor_client.post("/api/v1/clinics/departments", json={"clinic_id": clinic_id, "name": "General", "code": "GEN"}, headers=admin_headers)
    dept_id = dept_res.json()["id"]

    doc_u = await idor_client.post("/api/v1/auth/register", json={"email": "doc_enc@clinic.com", "password": "Password123!", "full_name": "Dr. Enc", "role": "DOCTOR"})
    doc_res = await idor_client.post("/api/v1/doctors/", json={"user_id": doc_u.json()["id"], "clinic_id": clinic_id, "department_id": dept_id, "full_name": "Dr. Enc", "license_number": "LIC-888", "specialization": "General", "consultation_fee": 100}, headers=admin_headers)
    doctor_id = doc_res.json()["id"]

    doc_login = await idor_client.post("/api/v1/auth/login", json={"email": "doc_enc@clinic.com", "password": "Password123!"})
    doc_headers = {"Authorization": f"Bearer {doc_login.json()['access_token']}"}

    # Patients A and B
    pA_u = await idor_client.post("/api/v1/auth/register", json={"email": "patient_a_enc@clinic.com", "password": "Password123!", "full_name": "Patient A", "role": "PATIENT"})
    pA_login = await idor_client.post("/api/v1/auth/login", json={"email": "patient_a_enc@clinic.com", "password": "Password123!"})
    headersA = {"Authorization": f"Bearer {pA_login.json()['access_token']}"}
    pA_me = await idor_client.get("/api/v1/patients/me", headers=headersA)
    patient_a_id = pA_me.json()["id"]

    pB_u = await idor_client.post("/api/v1/auth/register", json={"email": "patient_b_enc@clinic.com", "password": "Password123!", "full_name": "Patient B", "role": "PATIENT"})
    pB_login = await idor_client.post("/api/v1/auth/login", json={"email": "patient_b_enc@clinic.com", "password": "Password123!"})
    headersB = {"Authorization": f"Bearer {pB_login.json()['access_token']}"}
    pB_me = await idor_client.get("/api/v1/patients/me", headers=headersB)
    patient_b_id = pB_me.json()["id"]

    # Doctor records encounter for Patient B
    enc_resp = await idor_client.post("/api/v1/encounters/", json={
        "patient_id": patient_b_id,
        "doctor_id": doctor_id,
        "chief_complaint": "Sensitive Medical Complaint",
        "assessment": "Confidential Diagnosis"
    }, headers=doc_headers)
    assert enc_resp.status_code == 201

    # 1. Patient B views own encounter timeline -> ALLOWED
    view_b = await idor_client.get(f"/api/v1/encounters/patient/{patient_b_id}", headers=headersB)
    assert view_b.status_code == 200
    assert len(view_b.json()) == 1

    # 2. Patient A attempts to view Patient B's encounter timeline -> 403 FORBIDDEN
    view_b_by_a = await idor_client.get(f"/api/v1/encounters/patient/{patient_b_id}", headers=headersA)
    assert view_b_by_a.status_code == 403
    assert view_b_by_a.json()["error"]["code"] == "PERMISSION_DENIED"

    # 3. Doctor views Patient B's encounter timeline -> ALLOWED
    view_b_by_doc = await idor_client.get(f"/api/v1/encounters/patient/{patient_b_id}", headers=doc_headers)
    assert view_b_by_doc.status_code == 200


@pytest.mark.asyncio
async def test_medical_document_download_idor(idor_client: AsyncClient):
    """VULNERABILITY 3: Verify document download URLs are not issued to unauthorized callers."""
    # 1. Register Patient A and Patient B
    pA_u = await idor_client.post("/api/v1/auth/register", json={"email": "patient_a_doc@clinic.com", "password": "Password123!", "full_name": "Patient A", "role": "PATIENT"})
    pA_login = await idor_client.post("/api/v1/auth/login", json={"email": "patient_a_doc@clinic.com", "password": "Password123!"})
    headersA = {"Authorization": f"Bearer {pA_login.json()['access_token']}"}
    pA_me = await idor_client.get("/api/v1/patients/me", headers=headersA)
    patient_a_id = pA_me.json()["id"]

    pB_u = await idor_client.post("/api/v1/auth/register", json={"email": "patient_b_doc@clinic.com", "password": "Password123!", "full_name": "Patient B", "role": "PATIENT"})
    pB_login = await idor_client.post("/api/v1/auth/login", json={"email": "patient_b_doc@clinic.com", "password": "Password123!"})
    headersB = {"Authorization": f"Bearer {pB_login.json()['access_token']}"}
    pB_me = await idor_client.get("/api/v1/patients/me", headers=headersB)
    patient_b_id = pB_me.json()["id"]

    # Doctor
    doc_u = await idor_client.post("/api/v1/auth/register", json={"email": "doc_download@clinic.com", "password": "Password123!", "full_name": "Dr. Doc", "role": "DOCTOR"})
    doc_login = await idor_client.post("/api/v1/auth/login", json={"email": "doc_download@clinic.com", "password": "Password123!"})
    doc_headers = {"Authorization": f"Bearer {doc_login.json()['access_token']}"}
    doc_user_id = doc_u.json()["id"]

    # 2. Patient A uploads a medical document
    checksum = "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    up_resp = await idor_client.post("/api/v1/documents/upload-url", json={
        "patient_id": patient_a_id,
        "file_name": "lab_results_confidential.pdf",
        "file_size": 1024,
        "mime_type": "application/pdf",
        "checksum_sha256": checksum,
        "document_type": "LAB_REPORT"
    }, headers=headersA)
    assert up_resp.status_code == 201
    doc_id = up_resp.json()["document_id"]

    # 3. Patient A requests download URL -> ALLOWED
    dl_a = await idor_client.get(f"/api/v1/documents/{doc_id}/download-url", headers=headersA)
    assert dl_a.status_code == 200
    assert "download_url" in dl_a.json()

    # 4. Patient B attempts to download Patient A's document -> 403 FORBIDDEN
    dl_b = await idor_client.get(f"/api/v1/documents/{doc_id}/download-url", headers=headersB)
    assert dl_b.status_code == 403
    assert dl_b.json()["error"]["code"] == "PERMISSION_DENIED"

    # 5. Doctor without consent attempts download -> 403 CONSENT_REQUIRED
    dl_doc_no_consent = await idor_client.get(f"/api/v1/documents/{doc_id}/download-url", headers=doc_headers)
    assert dl_doc_no_consent.status_code == 403
    assert dl_doc_no_consent.json()["error"]["code"] == "CONSENT_REQUIRED"

    # 6. Doctor requests consent, Patient A grants it
    consent_req = await idor_client.post("/api/v1/consent/request", json={
        "patient_id": patient_a_id,
        "data_scope": "FULL_TIMELINE",
        "reason": "Reviewing lab reports"
    }, headers=doc_headers)
    assert consent_req.status_code == 201
    consent_id = consent_req.json()["id"]

    grant_resp = await idor_client.post(f"/api/v1/consent/{consent_id}/grant", json={"duration_days": 3}, headers=headersA)
    assert grant_resp.status_code == 200

    # 7. Doctor with active consent requests download URL -> ALLOWED
    dl_doc_with_consent = await idor_client.get(f"/api/v1/documents/{doc_id}/download-url", headers=doc_headers)
    assert dl_doc_with_consent.status_code == 200
    assert "download_url" in dl_doc_with_consent.json()


@pytest.mark.asyncio
async def test_consent_grant_revoke_idor(idor_client: AsyncClient):
    """VULNERABILITY 4: Verify Patient B cannot grant or revoke consent records for Patient A."""
    # Patients A and B
    pA_u = await idor_client.post("/api/v1/auth/register", json={"email": "patient_a_c@clinic.com", "password": "Password123!", "full_name": "Patient A", "role": "PATIENT"})
    pA_login = await idor_client.post("/api/v1/auth/login", json={"email": "patient_a_c@clinic.com", "password": "Password123!"})
    headersA = {"Authorization": f"Bearer {pA_login.json()['access_token']}"}
    pA_me = await idor_client.get("/api/v1/patients/me", headers=headersA)
    patient_a_id = pA_me.json()["id"]

    pB_u = await idor_client.post("/api/v1/auth/register", json={"email": "patient_b_c@clinic.com", "password": "Password123!", "full_name": "Patient B", "role": "PATIENT"})
    pB_login = await idor_client.post("/api/v1/auth/login", json={"email": "patient_b_c@clinic.com", "password": "Password123!"})
    headersB = {"Authorization": f"Bearer {pB_login.json()['access_token']}"}

    # Doctor
    doc_u = await idor_client.post("/api/v1/auth/register", json={"email": "doc_c@clinic.com", "password": "Password123!", "full_name": "Dr. Consent", "role": "DOCTOR"})
    doc_login = await idor_client.post("/api/v1/auth/login", json={"email": "doc_c@clinic.com", "password": "Password123!"})
    doc_headers = {"Authorization": f"Bearer {doc_login.json()['access_token']}"}

    # Doctor requests consent for Patient A
    consent_req = await idor_client.post("/api/v1/consent/request", json={
        "patient_id": patient_a_id,
        "data_scope": "PRESCRIPTIONS",
        "reason": "Prescription check"
    }, headers=doc_headers)
    assert consent_req.status_code == 201
    consent_id = consent_req.json()["id"]

    # 1. Patient B attempts to grant Patient A's consent -> 403 FORBIDDEN
    grant_by_b = await idor_client.post(f"/api/v1/consent/{consent_id}/grant", json={"duration_days": 7}, headers=headersB)
    assert grant_by_b.status_code == 403
    assert grant_by_b.json()["error"]["code"] == "PERMISSION_DENIED"

    # 2. Patient B attempts to revoke Patient A's consent -> 403 FORBIDDEN
    revoke_by_b = await idor_client.post(f"/api/v1/consent/{consent_id}/revoke", headers=headersB)
    assert revoke_by_b.status_code == 403
    assert revoke_by_b.json()["error"]["code"] == "PERMISSION_DENIED"

    # 3. Patient A grants own consent -> ALLOWED
    grant_by_a = await idor_client.post(f"/api/v1/consent/{consent_id}/grant", json={"duration_days": 7}, headers=headersA)
    assert grant_by_a.status_code == 200
    assert grant_by_a.json()["status"] == "GRANTED"

    # 4. Patient A revokes own consent -> ALLOWED
    revoke_by_a = await idor_client.post(f"/api/v1/consent/{consent_id}/revoke", headers=headersA)
    assert revoke_by_a.status_code == 200
    assert revoke_by_a.json()["status"] == "REVOKED"


@pytest.mark.asyncio
async def test_patient_documents_and_consent_listing_idor(idor_client: AsyncClient):
    """Verify document & consent listing endpoints prevent cross-patient IDOR enumeration."""
    # Patients A and B
    pA_u = await idor_client.post("/api/v1/auth/register", json={"email": "pat_list_a@clinic.com", "password": "Password123!", "full_name": "Patient List A", "role": "PATIENT"})
    pA_login = await idor_client.post("/api/v1/auth/login", json={"email": "pat_list_a@clinic.com", "password": "Password123!"})
    headersA = {"Authorization": f"Bearer {pA_login.json()['access_token']}"}
    pA_me = await idor_client.get("/api/v1/patients/me", headers=headersA)
    patient_a_id = pA_me.json()["id"]

    pB_u = await idor_client.post("/api/v1/auth/register", json={"email": "pat_list_b@clinic.com", "password": "Password123!", "full_name": "Patient List B", "role": "PATIENT"})
    pB_login = await idor_client.post("/api/v1/auth/login", json={"email": "pat_list_b@clinic.com", "password": "Password123!"})
    headersB = {"Authorization": f"Bearer {pB_login.json()['access_token']}"}
    pB_me = await idor_client.get("/api/v1/patients/me", headers=headersB)
    patient_b_id = pB_me.json()["id"]

    # 1. Patient A uploads a document
    up_resp = await idor_client.post("/api/v1/documents/upload-url", json={
        "patient_id": patient_a_id,
        "file_name": "mri_scan.pdf",
        "file_size": 2048,
        "mime_type": "application/pdf",
        "checksum_sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
        "document_type": "RADIOLOGY_SCAN"
    }, headers=headersA)
    assert up_resp.status_code == 201
    doc_id = up_resp.json()["document_id"]

    # 2. Patient A lists own documents -> ALLOWED
    docs_a = await idor_client.get(f"/api/v1/documents/patient/{patient_a_id}", headers=headersA)
    assert docs_a.status_code == 200
    assert len(docs_a.json()) == 1

    # 3. Patient B lists Patient A's documents -> 403 FORBIDDEN
    docs_b_attempt = await idor_client.get(f"/api/v1/documents/patient/{patient_a_id}", headers=headersB)
    assert docs_b_attempt.status_code == 403
    assert docs_b_attempt.json()["error"]["code"] == "PERMISSION_DENIED"

    # 4. Patient A lists own consents -> ALLOWED
    cons_a = await idor_client.get(f"/api/v1/consent/patient/{patient_a_id}", headers=headersA)
    assert cons_a.status_code == 200

    # 5. Patient B lists Patient A's consents -> 403 FORBIDDEN
    cons_b_attempt = await idor_client.get(f"/api/v1/consent/patient/{patient_a_id}", headers=headersB)
    assert cons_b_attempt.status_code == 403
    assert cons_b_attempt.json()["error"]["code"] == "PERMISSION_DENIED"


@pytest.mark.asyncio
async def test_disallowed_mime_type_rejected(idor_client: AsyncClient):
    """Verify upload rejection for executable/disallowed MIME types."""
    pA_u = await idor_client.post("/api/v1/auth/register", json={"email": "pat_mime@clinic.com", "password": "Password123!", "full_name": "Patient Mime", "role": "PATIENT"})
    pA_login = await idor_client.post("/api/v1/auth/login", json={"email": "pat_mime@clinic.com", "password": "Password123!"})
    headersA = {"Authorization": f"Bearer {pA_login.json()['access_token']}"}
    pA_me = await idor_client.get("/api/v1/patients/me", headers=headersA)
    patient_a_id = pA_me.json()["id"]

    bad_upload = await idor_client.post("/api/v1/documents/upload-url", json={
        "patient_id": patient_a_id,
        "file_name": "malicious.exe",
        "file_size": 1024,
        "mime_type": "application/x-msdownload",
        "checksum_sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
        "document_type": "OTHER"
    }, headers=headersA)
    assert bad_upload.status_code == 422


@pytest.mark.asyncio
async def test_admin_rbac_and_audit_boundaries(idor_client: AsyncClient):
    """Verify ADMIN endpoints and audit logs strictly enforce RBAC."""
    # 1. Register users for all roles
    admin_u = await idor_client.post("/api/v1/auth/register", json={"email": "admin_rbac@clinic.com", "password": "Password123!", "full_name": "Super Admin", "role": "ADMIN"})
    admin_login = await idor_client.post("/api/v1/auth/login", json={"email": "admin_rbac@clinic.com", "password": "Password123!"})
    admin_headers = {"Authorization": f"Bearer {admin_login.json()['access_token']}"}

    staff_u = await idor_client.post("/api/v1/auth/register", json={"email": "staff_rbac@clinic.com", "password": "Password123!", "full_name": "Staff User", "role": "STAFF"})
    staff_login = await idor_client.post("/api/v1/auth/login", json={"email": "staff_rbac@clinic.com", "password": "Password123!"})
    staff_headers = {"Authorization": f"Bearer {staff_login.json()['access_token']}"}

    pat_u = await idor_client.post("/api/v1/auth/register", json={"email": "pat_rbac@clinic.com", "password": "Password123!", "full_name": "Patient User", "role": "PATIENT"})
    pat_login = await idor_client.post("/api/v1/auth/login", json={"email": "pat_rbac@clinic.com", "password": "Password123!"})
    pat_headers = {"Authorization": f"Bearer {pat_login.json()['access_token']}"}

    doc_u = await idor_client.post("/api/v1/auth/register", json={"email": "doc_rbac@clinic.com", "password": "Password123!", "full_name": "Doctor User", "role": "DOCTOR"})
    doc_login = await idor_client.post("/api/v1/auth/login", json={"email": "doc_rbac@clinic.com", "password": "Password123!"})
    doc_headers = {"Authorization": f"Bearer {doc_login.json()['access_token']}"}

    # 2. Audit logs: ONLY ADMIN allowed
    assert (await idor_client.get("/api/v1/admin/audit-logs", headers=admin_headers)).status_code == 200
    assert (await idor_client.get("/api/v1/admin/audit-logs", headers=staff_headers)).status_code == 403
    assert (await idor_client.get("/api/v1/admin/audit-logs", headers=pat_headers)).status_code == 403
    assert (await idor_client.get("/api/v1/admin/audit-logs", headers=doc_headers)).status_code == 403

    # 3. Clinic creation: ONLY ADMIN allowed
    clinic_payload = {"name": "Admin Only Clinic", "address": "777 Blvd", "phone": "555-7777"}
    assert (await idor_client.post("/api/v1/clinics/", json=clinic_payload, headers=staff_headers)).status_code == 403
    assert (await idor_client.post("/api/v1/clinics/", json=clinic_payload, headers=pat_headers)).status_code == 403
    assert (await idor_client.post("/api/v1/clinics/", json=clinic_payload, headers=doc_headers)).status_code == 403
    
    admin_clinic = await idor_client.post("/api/v1/clinics/", json=clinic_payload, headers=admin_headers)
    assert admin_clinic.status_code == 201
    clinic_id = admin_clinic.json()["id"]

    # 4. Department creation: ONLY ADMIN allowed
    dept_payload = {"clinic_id": clinic_id, "name": "Cardiology", "code": "CARD"}
    assert (await idor_client.post("/api/v1/clinics/departments", json=dept_payload, headers=staff_headers)).status_code == 403
    admin_dept = await idor_client.post("/api/v1/clinics/departments", json=dept_payload, headers=admin_headers)
    assert admin_dept.status_code == 201
    dept_id = admin_dept.json()["id"]

    # 5. Staff creation: ONLY ADMIN allowed
    staff_payload = {"user_id": staff_u.json()["id"], "clinic_id": clinic_id, "department_id": dept_id, "full_name": "Staff User", "employee_id": "EMP-001"}
    assert (await idor_client.post("/api/v1/clinics/staff", json=staff_payload, headers=staff_headers)).status_code == 403
    admin_staff_res = await idor_client.post("/api/v1/clinics/staff", json=staff_payload, headers=admin_headers)
    assert admin_staff_res.status_code == 201

    # 6. Doctor creation: ONLY ADMIN allowed
    doc_payload = {"user_id": doc_u.json()["id"], "clinic_id": clinic_id, "department_id": dept_id, "full_name": "Dr. RBAC", "license_number": "LIC-RBAC", "specialization": "Cardiology", "consultation_fee": 150}
    assert (await idor_client.post("/api/v1/doctors/", json=doc_payload, headers=staff_headers)).status_code == 403
    admin_doc_res = await idor_client.post("/api/v1/doctors/", json=doc_payload, headers=admin_headers)
    assert admin_doc_res.status_code == 201

    # 7. Patient list endpoint: DOCTOR, STAFF, ADMIN allowed; PATIENT forbidden
    assert (await idor_client.get("/api/v1/patients/", headers=admin_headers)).status_code == 200
    assert (await idor_client.get("/api/v1/patients/", headers=staff_headers)).status_code == 200
    assert (await idor_client.get("/api/v1/patients/", headers=doc_headers)).status_code == 200
    assert (await idor_client.get("/api/v1/patients/", headers=pat_headers)).status_code == 403

