from typing import Any, Dict, Optional
from fastapi import HTTPException, status


class AppException(HTTPException):
    """Base application exception returning standardized JSON error structure."""

    def __init__(
        self,
        code: str,
        message: str,
        status_code: int = status.HTTP_400_BAD_REQUEST,
        details: Optional[Dict[str, Any]] = None,
        headers: Optional[Dict[str, str]] = None,
    ):
        self.code = code
        self.message = message
        self.details = details or {}
        super().__init__(status_code=status_code, detail=message, headers=headers)


class AuthenticationException(AppException):
    def __init__(
        self,
        message: str = "Invalid authentication credentials or expired token.",
        code: str = "AUTHENTICATION_FAILED",
    ):
        super().__init__(
            code=code,
            message=message,
            status_code=status.HTTP_401_UNAUTHORIZED,
            headers={"WWW-Authenticate": "Bearer"},
        )


class PermissionDeniedException(AppException):
    def __init__(
        self,
        message: str = "You do not have permission to access or perform this action.",
        code: str = "PERMISSION_DENIED",
    ):
        super().__init__(
            code=code,
            message=message,
            status_code=status.HTTP_403_FORBIDDEN,
        )


class ResourceNotFoundException(AppException):
    def __init__(
        self,
        resource_name: str = "Resource",
        resource_id: Optional[str] = None,
        code: str = "RESOURCE_NOT_FOUND",
    ):
        msg = f"{resource_name} not found." if not resource_id else f"{resource_name} '{resource_id}' not found."
        super().__init__(
            code=code,
            message=msg,
            status_code=status.HTTP_404_NOT_FOUND,
        )


class ConflictException(AppException):
    def __init__(
        self,
        message: str = "Resource conflict or concurrent state change.",
        code: str = "CONFLICT_ERROR",
    ):
        super().__init__(
            code=code,
            message=message,
            status_code=status.HTTP_409_CONFLICT,
        )


class ValidationException(AppException):
    def __init__(
        self,
        message: str = "Invalid input or invariant validation failure.",
        code: str = "VALIDATION_ERROR",
        details: Optional[Dict[str, Any]] = None,
    ):
        super().__init__(
            code=code,
            message=message,
            status_code=422,
            details=details,
        )


class ConsentRequiredException(AppException):
    def __init__(
        self,
        message: str = "Patient consent required to access this medical record.",
        code: str = "CONSENT_REQUIRED",
    ):
        super().__init__(
            code=code,
            message=message,
            status_code=status.HTTP_403_FORBIDDEN,
        )
