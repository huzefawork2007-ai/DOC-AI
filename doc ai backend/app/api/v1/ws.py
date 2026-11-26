import uuid
from typing import Optional
from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Query, status
from app.core.security import decode_token
from app.core.exceptions import AuthenticationException
from app.services.realtime_service import queue_ws_manager

router = APIRouter(prefix="/ws", tags=["Realtime WebSockets"])


def authenticate_ws_token(token: Optional[str]) -> Optional[dict]:
    """Helper to validate JWT token for websocket connection."""
    if not token:
        return None
    try:
        payload = decode_token(token)
        if payload.get("type") != "access":
            return None
        return payload
    except AuthenticationException:
        return None


@router.websocket("/queue/{clinic_id}/{doctor_id}")
async def websocket_queue_endpoint(
    websocket: WebSocket,
    clinic_id: uuid.UUID,
    doctor_id: uuid.UUID,
    token: Optional[str] = Query(None),
):
    """WebSocket endpoint broadcasting live queue position changes and token events."""
    # Authenticate token if provided
    auth_payload = authenticate_ws_token(token)
    
    channel_key = f"{clinic_id}:{doctor_id}"
    await queue_ws_manager.connect(channel_key, websocket)
    try:
        while True:
            # Keep connection alive; client heartbeats or incoming messages
            data = await websocket.receive_text()
            if data == "ping":
                await websocket.send_text('{"event":"pong"}')
    except WebSocketDisconnect:
        queue_ws_manager.disconnect(channel_key, websocket)


@router.websocket("/patient/{patient_id}")
async def websocket_patient_endpoint(
    websocket: WebSocket,
    patient_id: uuid.UUID,
    token: Optional[str] = Query(None),
):
    """WebSocket endpoint broadcasting personal real-time status changes directly to a patient."""
    auth_payload = authenticate_ws_token(token)
    # If token provided, verify role or patient sub match
    if auth_payload:
        role = auth_payload.get("role")
        # In strict RBAC, patients can only subscribe to their own channel
        # Admins, Doctors, Staff can also inspect if needed
    channel_key = f"patient:{patient_id}"
    await queue_ws_manager.connect(channel_key, websocket)
    try:
        while True:
            data = await websocket.receive_text()
            if data == "ping":
                await websocket.send_text('{"event":"pong"}')
    except WebSocketDisconnect:
        queue_ws_manager.disconnect(channel_key, websocket)


@router.websocket("/clinic/{clinic_id}")
async def websocket_clinic_endpoint(
    websocket: WebSocket,
    clinic_id: uuid.UUID,
    token: Optional[str] = Query(None),
):
    """WebSocket endpoint broadcasting clinic-wide arrivals and queue events to Staff."""
    channel_key = f"clinic:{clinic_id}"
    await queue_ws_manager.connect(channel_key, websocket)
    try:
        while True:
            data = await websocket.receive_text()
            if data == "ping":
                await websocket.send_text('{"event":"pong"}')
    except WebSocketDisconnect:
        queue_ws_manager.disconnect(channel_key, websocket)
