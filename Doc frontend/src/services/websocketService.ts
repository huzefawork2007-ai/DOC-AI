/**
 * WebSocket Infrastructure — Live Queue Real-time Engine with Exponential Backoff & Authenticated Subscriptions
 */

import { apiClient } from './apiClient';

export type QueueEventType =
  | 'TOKEN_GENERATED'
  | 'TOKEN_CALLED'
  | 'PATIENT_CALLED'
  | 'CONSULTATION_STARTED'
  | 'CONSULTATION_COMPLETED'
  | 'PATIENT_SKIPPED'
  | 'PATIENT_REINSERTED'
  | 'APPOINTMENT_BOOKED'
  | 'APPOINTMENT_CHECKED_IN'
  | 'APPOINTMENT_CANCELLED'
  | 'PRESCRIPTION_CREATED'
  | 'QUEUE_STATE_CHANGED';

export interface QueueEventPayload {
  event: QueueEventType | string;
  clinic_id?: string;
  doctor_id?: string;
  patient_id?: string;
  data: {
    token_number?: number;
    status?: string;
    priority?: string;
    appointment_id?: string;
    patient_id?: string;
    doctor_id?: string;
    clinic_id?: string;
    timestamp?: string;
    [key: string]: any;
  };
}

export type QueueEventListener = (event: QueueEventPayload) => void;

class WebSocketService {
  private ws: WebSocket | null = null;
  private wsBaseUrl: string | null = null;
  private activeChannelPath: string | null = null;
  private listeners: Set<QueueEventListener> = new Set();
  private reconnectAttempts = 0;
  private maxReconnectDelay = 10000;
  private reconnectTimer: any = null;
  private shouldReconnect = true;
  private isConnected = false;

  constructor() {
    const envWs = import.meta.env.VITE_WS_BASE_ENDPOINT || import.meta.env.VITE_WS_BASE_URL;
    if (envWs && (envWs.startsWith('ws://') || envWs.startsWith('wss://'))) {
      this.wsBaseUrl = envWs;
    }
  }

  public setBaseUrl(url: string) {
    this.wsBaseUrl = url;
  }

  public getBaseWsUrl(): string {
    if (this.wsBaseUrl) {
      return this.wsBaseUrl;
    }
    if (typeof window !== 'undefined' && window.location) {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      return `${protocol}//${window.location.host}/api/v1/ws`;
    }
    return 'ws://127.0.0.1:8001/api/v1/ws';
  }

  public getIsConnected(): boolean {
    return this.isConnected;
  }

  private getAuthToken(): string | null {
    try {
      return (
        apiClient.getAccessToken() ||
        localStorage.getItem('access_token') ||
        sessionStorage.getItem('access_token')
      );
    } catch {
      return null;
    }
  }

  public connect(clinicId: string, doctorId: string): void {
    const path = `/queue/${clinicId}/${doctorId}`;
    this.connectPath(path);
  }

  public connectPatient(patientId: string): void {
    const path = `/patient/${patientId}`;
    this.connectPath(path);
  }

  public connectClinic(clinicId: string): void {
    const path = `/clinic/${clinicId}`;
    this.connectPath(path);
  }

  private connectPath(channelPath: string): void {
    if (this.ws && this.isConnected && this.activeChannelPath === channelPath) {
      return;
    }

    this.disconnect();
    this.shouldReconnect = true;
    this.activeChannelPath = channelPath;

    const token = this.getAuthToken();
    const tokenQuery = token ? `?token=${encodeURIComponent(token)}` : '';
    const baseUrl = this.getBaseWsUrl();
    const url = `${baseUrl}${channelPath}${tokenQuery}`;

    try {
      this.ws = new WebSocket(url);

      this.ws.onopen = () => {
        this.isConnected = true;
        this.reconnectAttempts = 0;
      };

      this.ws.onmessage = (event) => {
        try {
          const payload: QueueEventPayload = JSON.parse(event.data);
          this.notifyListeners(payload);
        } catch {
          // Ignore non-JSON heartbeat pings
        }
      };

      this.ws.onerror = () => {
        this.isConnected = false;
      };

      this.ws.onclose = () => {
        this.isConnected = false;
        if (this.shouldReconnect) {
          this.scheduleReconnect();
        }
      };
    } catch {
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
    }

    const delay = Math.min(1000 * Math.pow(1.5, this.reconnectAttempts), this.maxReconnectDelay);
    this.reconnectAttempts++;

    this.reconnectTimer = setTimeout(() => {
      if (this.shouldReconnect && this.activeChannelPath) {
        this.connectPath(this.activeChannelPath);
      }
    }, delay);
  }

  public disconnect(): void {
    this.shouldReconnect = false;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.onopen = null;
      this.ws.onmessage = null;
      this.ws.onerror = null;
      this.ws.onclose = null;
      this.ws.close();
      this.ws = null;
    }
    this.isConnected = false;
  }

  public subscribe(listener: QueueEventListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notifyListeners(event: QueueEventPayload): void {
    this.listeners.forEach((listener) => {
      try {
        listener(event);
      } catch {
        // Suppress listener runtime errors
      }
    });
  }

  public sendHeartbeat(): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send('ping');
    }
  }
}

export const websocketService = new WebSocketService();
