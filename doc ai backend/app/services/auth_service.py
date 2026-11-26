from datetime import datetime, timedelta, timezone
import uuid
from typing import Optional, Tuple
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.exceptions import AuthenticationException, ConflictException, ResourceNotFoundException
from app.core.security import (
    hash_password,
    verify_password,
    create_access_token,
    create_refresh_token,
    decode_token,
)
from app.models.user import User, UserSession
from app.models.patient import Patient
from app.models.enums import UserRole
from app.schemas.auth import TokenResponse, UserRegister
from app.services.audit_service import AuditService


class AuthService:
    @staticmethod
    async def register_user(db: AsyncSession, data: UserRegister) -> User:
        """Register a new user identity (and default patient profile if PATIENT role)."""
        existing = await db.execute(select(User).where(User.email == data.email.lower()))
        if existing.scalar_one_or_none():
            raise ConflictException(f"User with email '{data.email}' already exists.", code="EMAIL_EXISTS")

        user = User(
            email=data.email.lower(),
            password_hash=hash_password(data.password),
            role=data.role,
            is_active=True,
        )
        db.add(user)
        await db.flush()

        # If user registered as PATIENT, auto-create initial patient profile
        if data.role == UserRole.PATIENT:
            patient = Patient(
                user_id=user.id,
                full_name=data.full_name,
                dob=data.dob or datetime.now(timezone.utc).date(),
                gender=data.gender.upper() if data.gender else "UNSPECIFIED",
                phone=data.phone or "000-000-0000",
            )
            db.add(patient)
            await db.flush()

        await AuditService.log_event(
            db, action="USER_REGISTERED", resource_type="User", resource_id=str(user.id), actor_id=user.id
        )

        return user

    @staticmethod
    async def authenticate_user(
        db: AsyncSession, email: str, password: str, ip_address: Optional[str] = None, user_agent: Optional[str] = None
    ) -> TokenResponse:
        """Authenticate user credentials and issue session-backed access and refresh tokens."""
        stmt = select(User).where(User.email == email.lower())
        result = await db.execute(stmt)
        user = result.scalar_one_or_none()

        if not user or not user.is_active:
            raise AuthenticationException("Invalid email or password.")

        if user.is_locked:
            locked_until = user.locked_until
            if locked_until and locked_until.tzinfo is None:
                locked_until = locked_until.replace(tzinfo=timezone.utc)
            if locked_until and datetime.now(timezone.utc) < locked_until:
                raise AuthenticationException("Account is locked due to multiple failed login attempts.", code="ACCOUNT_LOCKED")
            else:
                user.is_locked = False
                user.login_attempts = 0

        if not verify_password(password, user.password_hash):
            user.login_attempts += 1
            if user.login_attempts >= settings.MAX_LOGIN_ATTEMPTS:
                user.is_locked = True
                user.locked_until = datetime.now(timezone.utc) + timedelta(minutes=settings.ACCOUNT_LOCK_MINUTES)
                await AuditService.log_event(
                    db, action="ACCOUNT_LOCKED", resource_type="User", resource_id=str(user.id), status="SECURITY_ALERT"
                )
            await db.flush()
            raise AuthenticationException("Invalid email or password.")

        # Reset login attempts on success
        user.login_attempts = 0

        # Create session record
        session_id = uuid.uuid4()
        family_id = uuid.uuid4()
        refresh_expires = datetime.now(timezone.utc) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)

        access_token = create_access_token(user_id=str(user.id), role=user.role.value, session_id=str(session_id))
        refresh_token = create_refresh_token(user_id=str(user.id), session_id=str(session_id), family_id=str(family_id))

        user_session = UserSession(
            id=session_id,
            user_id=user.id,
            family_id=family_id,
            refresh_token_hash=hash_password(refresh_token),
            expires_at=refresh_expires,
            ip_address=ip_address,
            user_agent=user_agent,
        )
        db.add(user_session)
        await db.flush()

        await AuditService.log_event(
            db, action="USER_LOGIN", resource_type="UserSession", resource_id=str(session_id), actor_id=user.id, ip_address=ip_address
        )

        return TokenResponse(
            access_token=access_token,
            refresh_token=refresh_token,
            token_type="bearer",
            expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        )

    @staticmethod
    async def refresh_tokens(db: AsyncSession, refresh_token: str) -> TokenResponse:
        """Refresh access token with rotation and automatic reuse theft detection."""
        payload = decode_token(refresh_token)
        if payload.get("type") != "refresh":
            raise AuthenticationException("Invalid token type for refresh endpoint.")

        session_id = uuid.UUID(payload["session_id"])
        family_id = uuid.UUID(payload["family_id"])
        user_id = uuid.UUID(payload["sub"])

        # Fetch session
        stmt = select(UserSession).where(UserSession.id == session_id)
        result = await db.execute(stmt)
        session = result.scalar_one_or_none()

        if not session:
            raise AuthenticationException("Session not found.")

        # REUSE DETECTION: If session is already revoked, an attacker is attempting to reuse an old refresh token!
        if session.revoked_at is not None:
            # Revoke entire session family immediately
            await db.execute(
                update(UserSession)
                .where(UserSession.family_id == family_id)
                .values(revoked_at=datetime.now(timezone.utc))
            )
            await AuditService.log_event(
                db, action="REFRESH_TOKEN_REUSE_DETECTED", resource_type="UserSession", resource_id=str(session_id), actor_id=user_id, status="SECURITY_ALERT"
            )
            raise AuthenticationException("Compromised session detected. All user sessions have been invalidated.", code="TOKEN_THEFT_DETECTED")

        expires_at = session.expires_at
        if expires_at.tzinfo is None:
            expires_at = expires_at.replace(tzinfo=timezone.utc)

        if datetime.now(timezone.utc) > expires_at:
            raise AuthenticationException("Refresh token has expired.")

        # Revoke current session (rotation)
        session.revoked_at = datetime.now(timezone.utc)

        # Issue new session in the same family
        new_session_id = uuid.uuid4()
        user_stmt = select(User).where(User.id == user_id)
        user_result = await db.execute(user_stmt)
        user = user_result.scalar_one()

        new_access_token = create_access_token(user_id=str(user.id), role=user.role.value, session_id=str(new_session_id))
        new_refresh_token = create_refresh_token(user_id=str(user.id), session_id=str(new_session_id), family_id=str(family_id))

        new_session = UserSession(
            id=new_session_id,
            user_id=user.id,
            family_id=family_id,
            refresh_token_hash=hash_password(new_refresh_token),
            expires_at=datetime.now(timezone.utc) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
        )
        db.add(new_session)
        await db.flush()

        return TokenResponse(
            access_token=new_access_token,
            refresh_token=new_refresh_token,
            token_type="bearer",
            expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        )

    @staticmethod
    async def logout_session(db: AsyncSession, session_id: uuid.UUID, actor_id: uuid.UUID) -> None:
        """Logout user and revoke session instantly."""
        stmt = select(UserSession).where(UserSession.id == session_id)
        result = await db.execute(stmt)
        session = result.scalar_one_or_none()
        if session:
            session.revoked_at = datetime.now(timezone.utc)
            await db.flush()
        await AuditService.log_event(
            db, action="USER_LOGOUT", resource_type="UserSession", resource_id=str(session_id), actor_id=actor_id
        )

    @staticmethod
    async def invalidate_all_user_sessions(db: AsyncSession, user_id: uuid.UUID) -> None:
        """Revoke all active sessions for a user (used on password change or account lock)."""
        await db.execute(
            update(UserSession)
            .where(UserSession.user_id == user_id, UserSession.revoked_at.is_(None))
            .values(revoked_at=datetime.now(timezone.utc))
        )
        await db.flush()
