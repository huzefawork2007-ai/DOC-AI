from typing import Dict, Any
from fastapi import APIRouter

router = APIRouter(tags=["Health & Status"])


@router.get("/health")
async def health_check() -> Dict[str, Any]:
    """Liveness probe."""
    return {"status": "healthy", "service": "clinic-backend"}


@router.get("/ready")
async def readiness_check() -> Dict[str, Any]:
    """Readiness probe."""
    return {"status": "ready"}
