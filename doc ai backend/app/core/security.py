from datetime import datetime, timedelta, timezone
import uuid
from typing import Any, Dict, Optional
import jwt
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError, VerificationError
from app.core.config import settings
from app.core.exceptions import AuthenticationException

# Initialize Argon2id password hasher with secure defaults
ph = PasswordHasher()


def hash_password(password: str) -> str:
    """Hash plaintext password using Argon2id algorithm."""
    return ph.hash(password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify plaintext password against Argon2id hash."""
    try:
        return ph.verify(hashed_password, plain_password)
    except (VerifyMismatchError, VerificationError):
        return False


def create_access_token(
    user_id: str,
    role: str,
    session_id: str,
    expires_delta: Optional[timedelta] = None,
) -> str:
    """Generate short-lived JWT access token."""
    now = datetime.now(timezone.utc)
    expire = now + (expires_delta or timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES))
    
    payload: Dict[str, Any] = {
        "sub": user_id,
        "role": role,
        "session_id": session_id,
        "type": "access",
        "iat": int(now.timestamp()),
        "exp": int(expire.timestamp()),
        "jti": str(uuid.uuid4()),
    }
    
    return jwt.encode(payload, settings.SECRET_KEY, algorithm=settings.JWT_ALGORITHM)


def create_refresh_token(
    user_id: str,
    session_id: str,
    family_id: str,
    expires_delta: Optional[timedelta] = None,
) -> str:
    """Generate long-lived JWT refresh token with rotation family tracking."""
    now = datetime.now(timezone.utc)
    expire = now + (expires_delta or timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS))
    
    payload: Dict[str, Any] = {
        "sub": user_id,
        "session_id": session_id,
        "family_id": family_id,
        "type": "refresh",
        "iat": int(now.timestamp()),
        "exp": int(expire.timestamp()),
        "jti": str(uuid.uuid4()),
    }
    
    return jwt.encode(payload, settings.SECRET_KEY, algorithm=settings.JWT_ALGORITHM)


def decode_token(token: str) -> Dict[str, Any]:
    """Decode and verify JWT token signature and expiration."""
    try:
        payload = jwt.decode(
            token,
            settings.SECRET_KEY,
            algorithms=[settings.JWT_ALGORITHM]
        )
        return payload
    except jwt.ExpiredSignatureError:
        raise AuthenticationException("Token has expired.", code="TOKEN_EXPIRED")
    except jwt.PyJWTError:
        raise AuthenticationException("Invalid authentication token.", code="TOKEN_INVALID")
