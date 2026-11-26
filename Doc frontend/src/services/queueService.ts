/**
 * Live Queue Engine Service — Atomic Token Generation, Next Patient Dispatch, State Transitions, Walk-in Triage
 */

import { apiClient } from './apiClient';
import { QueueEntryResponse, LiveQueueSummary, QueuePriority, PatientActiveTokenResponse } from '../types';

export interface TokenGeneratePayload {
  clinic_id: string;
  department_id: string;
  doctor_id: string;
  patient_id?: string;
  appointment_id?: string;
  priority?: QueuePriority;
}

export interface WalkInPayload {
  clinic_id: string;
  department_id: string;
  doctor_id: string;
  patient_full_name: string;
  patient_phone: string;
  concern?: string;
  details?: string;
  priority?: QueuePriority;
}

export interface QueueCallNextPayload {
  clinic_id: string;
  department_id: string;
  doctor_id: string;
}

export const QueueService = {
  async generateToken(payload: TokenGeneratePayload): Promise<QueueEntryResponse> {
    return apiClient.post('/queues/tokens', payload);
  },

  async generateQueueToken(payload: TokenGeneratePayload): Promise<QueueEntryResponse> {
    return this.generateToken(payload);
  },

  async registerWalkIn(payload: WalkInPayload): Promise<QueueEntryResponse> {
    return apiClient.post('/queues/walk-in', payload);
  },

  async callNextPatient(payload: QueueCallNextPayload): Promise<QueueEntryResponse> {
    return apiClient.post('/queues/call-next', payload);
  },

  async startConsultation(entryId: string): Promise<QueueEntryResponse> {
    return apiClient.post(`/queues/${entryId}/start-consultation`);
  },

  async completeConsultation(entryId: string): Promise<QueueEntryResponse> {
    return apiClient.post(`/queues/${entryId}/complete`);
  },

  async skipPatient(entryId: string): Promise<QueueEntryResponse> {
    return apiClient.post(`/queues/${entryId}/skip`);
  },

  async reinsertPatient(entryId: string): Promise<QueueEntryResponse> {
    return apiClient.post(`/queues/${entryId}/reinsert`);
  },

  async getMyActiveToken(): Promise<PatientActiveTokenResponse | null> {
    return apiClient.get('/queues/my-active-token');
  },

  async getLiveQueue(clinicId: string, doctorId: string): Promise<LiveQueueSummary> {
    return apiClient.get(`/queues/live/${clinicId}/${doctorId}`);
  },

  async getClinicQueue(clinicId: string, doctorId?: string, status?: string): Promise<QueueEntryResponse[]> {
    let url = `/queues/clinic/${clinicId}`;
    const params = new URLSearchParams();
    if (doctorId) params.append('doctor_id', doctorId);
    if (status && status !== 'ALL') params.append('status', status);
    const qs = params.toString();
    if (qs) url += `?${qs}`;
    return apiClient.get(url);
  },
};
