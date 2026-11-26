import pytest
from app.core.config import settings
from app.core.security import (
    hash_password,
    verify_password,
    create_access_token,
    create_refresh_token,
    decode_token,
)
from app.core.exceptions import (
    AuthenticationException,
    PermissionDeniedException,
    ResourceNotFoundException,
    ConsentRequiredException,
)


def test_password_hashing():
    password = "SecurePassword123!"
    hashed = hash_password(password)
    assert hashed != password
    assert verify_password(password, hashed) is True
    assert verify_password("WrongPassword", hashed) is False


def test_jwt_access_token_creation_and_decoding():
    user_id = "550e8400-e29b-41d4-a716-446655440000"
    role = "DOCTOR"
    session_id = "session_123"

    token = create_access_token(user_id=user_id, role=role, session_id=session_id)
    assert isinstance(token, str)

    payload = decode_token(token)
    assert payload["sub"] == user_id
    assert payload["role"] == role
    assert payload["session_id"] == session_id
    assert payload["type"] == "access"


def test_jwt_refresh_token_creation():
    user_id = "550e8400-e29b-41d4-a716-446655440000"
    session_id = "session_123"
    family_id = "family_456"

    token = create_refresh_token(user_id=user_id, session_id=session_id, family_id=family_id)
    payload = decode_token(token)

    assert payload["sub"] == user_id
    assert payload["session_id"] == session_id
    assert payload["family_id"] == family_id
    assert payload["type"] == "refresh"


def test_custom_exceptions():
    auth_exc = AuthenticationException("Invalid token", code="TOKEN_INVALID")
    assert auth_exc.status_code == 401
    assert auth_exc.code == "TOKEN_INVALID"

    perm_exc = PermissionDeniedException("Forbidden action")
    assert perm_exc.status_code == 403

    notFound_exc = ResourceNotFoundException("Patient", "123")
    assert notFound_exc.status_code == 404
    assert "Patient '123' not found." in notFound_exc.message

    consent_exc = ConsentRequiredException()
    assert consent_exc.status_code == 403
    assert consent_exc.code == "CONSENT_REQUIRED"
