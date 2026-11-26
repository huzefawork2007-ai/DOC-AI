from fastapi import APIRouter, Depends, Request, status
from sqlalchemy.ext.asyncio import AsyncSession
import uuid

from app.core.database import get_db
from app.core.dependencies import get_token_payload
from app.schemas.auth import UserRegister, UserLogin, TokenResponse, RefreshTokenRequest, UserResponse
from app.services.auth_service import AuthService
from app.models.user import User
from sqlalchemy import select

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post(
    "/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED
)
async def register(data: UserRegister, db: AsyncSession = Depends(get_db)):
    """Register a new user identity (Patient, Doctor, Staff, Admin)."""
    user = await AuthService.register_user(db, data)
    return user


@router.post("/login", response_model=TokenResponse)
async def login(data: UserLogin, request: Request, db: AsyncSession = Depends(get_db)):
    """Authenticate user credentials and issue session-backed access & refresh tokens."""
    client_ip = request.client.host if request.client else None
    user_agent = request.headers.get("User-Agent")
    tokens = await AuthService.authenticate_user(
        db, email=data.email, password=data.password, ip_address=client_ip, user_agent=user_agent
    )
    return tokens


@router.post("/refresh", response_model=TokenResponse)
async def refresh(data: RefreshTokenRequest, db: AsyncSession = Depends(get_db)):
    """Refresh access token with token rotation and theft reuse detection."""
    return await AuthService.refresh_tokens(db, data.refresh_token)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
async def logout(payload: dict = Depends(get_token_payload), db: AsyncSession = Depends(get_db)):
    """Invalidate current user session."""
    session_id = uuid.UUID(payload["session_id"])
    user_id = uuid.UUID(payload["sub"])
    await AuthService.logout_session(db, session_id=session_id, actor_id=user_id)
    return None


@router.get("/me", response_model=UserResponse)
async def get_me(payload: dict = Depends(get_token_payload), db: AsyncSession = Depends(get_db)):
    """Return currently authenticated user profile."""
    user_id = uuid.UUID(payload["sub"])
    stmt = select(User).where(User.id == user_id)
    result = await db.execute(stmt)
    user = result.scalar_one()
    return user
