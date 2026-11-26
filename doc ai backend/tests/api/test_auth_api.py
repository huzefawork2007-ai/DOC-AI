import pytest
import pytest_asyncio
from httpx import AsyncClient, ASGITransport
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker
from sqlalchemy.pool import StaticPool

from app.main import app
from app.core.database import Base, get_db


@pytest_asyncio.fixture
async def async_test_client():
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
async def test_user_registration_and_login_flow(async_test_client: AsyncClient):
    # 1. Register Patient
    reg_payload = {
        "email": "doctor1@clinic.com",
        "password": "SecurePassword123!",
        "full_name": "Dr. Alice Smith",
        "role": "DOCTOR"
    }
    reg_resp = await async_test_client.post("/api/v1/auth/register", json=reg_payload)
    assert reg_resp.status_code == 201, reg_resp.text
    data = reg_resp.json()
    assert data["email"] == "doctor1@clinic.com"
    assert data["role"] == "DOCTOR"

    # 2. Login Doctor
    login_payload = {
        "email": "doctor1@clinic.com",
        "password": "SecurePassword123!"
    }
    login_resp = await async_test_client.post("/api/v1/auth/login", json=login_payload)
    assert login_resp.status_code == 200, login_resp.text
    tokens = login_resp.json()
    assert "access_token" in tokens
    assert "refresh_token" in tokens

    # 3. GET /me
    headers = {"Authorization": f"Bearer {tokens['access_token']}"}
    me_resp = await async_test_client.get("/api/v1/auth/me", headers=headers)
    assert me_resp.status_code == 200
    assert me_resp.json()["email"] == "doctor1@clinic.com"

    # 4. Refresh Tokens
    ref_resp = await async_test_client.post("/api/v1/auth/refresh", json={"refresh_token": tokens["refresh_token"]})
    assert ref_resp.status_code == 200
    new_tokens = ref_resp.json()
    assert new_tokens["access_token"] != tokens["access_token"]
