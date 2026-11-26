from typing import List, Optional
from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.exceptions import AuthenticationException, PermissionDeniedException
from app.core.security import decode_token

# HTTP Bearer scheme
security_scheme = HTTPBearer(auto_error=False)


async def get_token_payload(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security_scheme),
) -> dict:
    """Extract and decode Bearer JWT token from Authorization header."""
    if not credentials or not credentials.credentials:
        raise AuthenticationException("Authorization token missing.")
    
    payload = decode_token(credentials.credentials)
    if payload.get("type") != "access":
        raise AuthenticationException("Invalid token type. Expected access token.")
    
    return payload


# Role-Based Permission Dependency Generator
def require_roles(allowed_roles: List[str]):
    """Enforce RBAC role permissions on route handlers."""
    async def role_checker(payload: dict = Depends(get_token_payload)) -> dict:
        user_role = payload.get("role")
        if not user_role or user_role not in allowed_roles:
            raise PermissionDeniedException(
                f"Role '{user_role}' is not authorized to access this resource. Required: {allowed_roles}"
            )
        return payload

    return role_checker
