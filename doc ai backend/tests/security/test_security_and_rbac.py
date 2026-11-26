import pytest
import pytest_asyncio
from httpx import AsyncClient, ASGITransport
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker
from sqlalchemy.pool import StaticPool

from app.main import app
from app.core.database import Base, get_db


@pytest_asyncio.fixture
async def security_client():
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
async def test_unauthenticated_request_rejected(security_client: AsyncClient):
    resp = await security_client.get("/api/v1/auth/me")
    assert resp.status_code == 401
    assert resp.json()["error"]["code"] == "AUTHENTICATION_FAILED"


@pytest.mark.asyncio
async def test_patient_calling_admin_endpoint_forbidden(security_client: AsyncClient):
    # 1. Register Patient
    reg_payload = {
        "email": "patient_rbac@clinic.com",
        "password": "SecurePassword123!",
        "full_name": "Bob Patient",
        "role": "PATIENT"
    }
    await security_client.post("/api/v1/auth/register", json=reg_payload)

    # 2. Login
    login_resp = await security_client.post("/api/v1/auth/login", json={"email": "patient_rbac@clinic.com", "password": "SecurePassword123!"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # 3. Call Admin audit logs -> must be forbidden
    audit_resp = await security_client.get("/api/v1/admin/audit-logs", headers=headers)
    assert audit_resp.status_code == 403
    assert audit_resp.json()["error"]["code"] == "PERMISSION_DENIED"
