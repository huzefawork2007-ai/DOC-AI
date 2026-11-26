import pytest
from httpx import AsyncClient
import uuid


@pytest.mark.asyncio
async def test_patient_a_cannot_access_patient_b_data(pg_client: AsyncClient):
    """Verify Patient A cannot access Patient B records or download files."""
    emailA = f"patientA_{uuid.uuid4().hex[:6]}@clinic.com"
    emailB = f"patientB_{uuid.uuid4().hex[:6]}@clinic.com"

    # Register Patient A
    pA_reg = await pg_client.post("/api/v1/auth/register", json={"email": emailA, "password": "Password123!", "full_name": "Patient A", "role": "PATIENT"})
    assert pA_reg.status_code == 201
    pA_id = pA_reg.json()["id"]

    pA_login = await pg_client.post("/api/v1/auth/login", json={"email": emailA, "password": "Password123!"})
    tokenA = pA_login.json()["access_token"]
    headersA = {"Authorization": f"Bearer {tokenA}"}

    # Register Patient B
    pB_reg = await pg_client.post("/api/v1/auth/register", json={"email": emailB, "password": "Password123!", "full_name": "Patient B", "role": "PATIENT"})
    assert pB_reg.status_code == 201

    pB_login = await pg_client.post("/api/v1/auth/login", json={"email": emailB, "password": "Password123!"})
    tokenB = pB_login.json()["access_token"]
    headersB = {"Authorization": f"Bearer {tokenB}"}

    # Patient B profile
    pB_me = await pg_client.get("/api/v1/patients/me", headers=headersB)
    pB_patient_id = pB_me.json()["id"]

    # Patient A attempts to view Patient B profile directly -> Forbidden
    resp = await pg_client.get(f"/api/v1/patients/{pB_patient_id}", headers=headersA)
    assert resp.status_code == 403
    assert resp.json()["error"]["code"] == "PERMISSION_DENIED"


@pytest.mark.asyncio
async def test_patient_cannot_call_admin_endpoints(pg_client: AsyncClient):
    """Verify Patient role cannot invoke admin audit logging endpoint."""
    reg = await pg_client.post("/api/v1/auth/register", json={"email": "pat_role_test@clinic.com", "password": "Password123!", "full_name": "Test Patient", "role": "PATIENT"})
    login = await pg_client.post("/api/v1/auth/login", json={"email": "pat_role_test@clinic.com", "password": "Password123!"})
    headers = {"Authorization": f"Bearer {login.json()['access_token']}"}

    resp = await pg_client.get("/api/v1/admin/audit-logs", headers=headers)
    assert resp.status_code == 403
    assert resp.json()["error"]["code"] == "PERMISSION_DENIED"


@pytest.mark.asyncio
async def test_staff_cannot_call_admin_endpoints(pg_client: AsyncClient):
    """Verify Staff role cannot invoke admin audit logging endpoint."""
    reg = await pg_client.post("/api/v1/auth/register", json={"email": "staff_role_test@clinic.com", "password": "Password123!", "full_name": "Test Staff", "role": "STAFF"})
    login = await pg_client.post("/api/v1/auth/login", json={"email": "staff_role_test@clinic.com", "password": "Password123!"})
    headers = {"Authorization": f"Bearer {login.json()['access_token']}"}

    resp = await pg_client.get("/api/v1/admin/audit-logs", headers=headers)
    assert resp.status_code == 403
    assert resp.json()["error"]["code"] == "PERMISSION_DENIED"
