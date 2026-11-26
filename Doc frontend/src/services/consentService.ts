/**
 * Patient Consent Service — Record Sharing Scope, Time-Limited Grants & Revocations
 */

import { apiClient } from './apiClient';
import { ConsentResponse, ConsentScope } from '../types';

export interface ConsentRequestPayload {
  patient_id: string;
  data_scope: ConsentScope;
  reason?: string;
}

export interface ConsentGrantPayload {
  duration_days: number;
}

export const ConsentService = {
  async requestConsent(payload: ConsentRequestPayload): Promise<ConsentResponse> {
    return apiClient.post('/consent/request', payload);
  },

  async grantConsent(consentId: string, payload: ConsentGrantPayload): Promise<ConsentResponse> {
    return apiClient.post(`/consent/${consentId}/grant`, payload);
  },

  async revokeConsent(consentId: string): Promise<ConsentResponse> {
    return apiClient.post(`/consent/${consentId}/revoke`);
  },

  async getPatientConsents(patientId: string): Promise<ConsentResponse[]> {
    return apiClient.get(`/consent/patient/${patientId}`);
  },
};
