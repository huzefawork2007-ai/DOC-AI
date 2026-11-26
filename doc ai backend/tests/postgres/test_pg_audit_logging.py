import pytest
from sqlalchemy import select
from sqlalchemy.ext.asyncio import async_sessionmaker
import uuid

from app.models.audit_log import AuditLog
from app.models.enums import UserRole
from app.schemas.auth import UserRegister
from app.services.auth_service import AuthService
from app.services.audit_service import AuditService


@pytest.mark.asyncio
async def test_real_postgres_sensitive_operations_generate_audit_logs(pg_engine):
    """Test that sensitive operations generate append-only audit records in PostgreSQL."""
    session_factory = async_sessionmaker(pg_engine, expire_on_commit=False)

    async with session_factory() as session:
        # 1. Register User -> generates audit log
        reg = UserRegister(email=f"audit_user_{uuid.uuid4().hex[:6]}@clinic.com", password="Password123!", full_name="Audit Test User", role=UserRole.PATIENT)
        user = await AuthService.register_user(session, reg)
        await session.commit()

        # Query audit_logs table in PostgreSQL
        stmt = select(AuditLog).where(AuditLog.actor_id == user.id, AuditLog.action == "USER_REGISTERED")
        result = await session.execute(stmt)
        audit_entry = result.scalar_one_or_none()

        assert audit_entry is not None
        assert audit_entry.resource_type == "User"
        assert audit_entry.resource_id == str(user.id)
        assert audit_entry.status == "SUCCESS"
