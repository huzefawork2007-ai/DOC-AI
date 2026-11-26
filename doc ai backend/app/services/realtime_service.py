import json
from typing import Dict, Set
from fastapi import WebSocket


class QueueWebSocketManager:
    def __init__(self):
        # Maps channel key (clinic_id:doctor_id) to set of active WebSocket connections
        self.active_connections: Dict[str, Set[WebSocket]] = {}

    async def connect(self, channel_key: str, websocket: WebSocket):
        await websocket.accept()
        if channel_key not in self.active_connections:
            self.active_connections[channel_key] = set()
        self.active_connections[channel_key].add(websocket)

    def disconnect(self, channel_key: str, websocket: WebSocket):
        if channel_key in self.active_connections:
            self.active_connections[channel_key].discard(websocket)
            if not self.active_connections[channel_key]:
                del self.active_connections[channel_key]

    async def broadcast_to_channel(self, channel_key: str, event_data: dict):
        """Broadcast live queue event to all subscribed connections on a channel."""
        if channel_key in self.active_connections:
            message = json.dumps(event_data)
            dead_connections = set()
            for connection in list(self.active_connections[channel_key]):
                try:
                    await connection.send_text(message)
                except Exception:
                    dead_connections.add(connection)
            
            for dead in dead_connections:
                self.active_connections[channel_key].discard(dead)

    async def broadcast_to_channels(self, channel_keys: list, event_data: dict):
        """Broadcast live event to multiple channel keys."""
        for key in channel_keys:
            if key:
                await self.broadcast_to_channel(str(key), event_data)


queue_ws_manager = QueueWebSocketManager()
