/**
 * Clinical Encounter Service — Consultation SOAP Notes, Vitals, Patient Timeline
 */

import { apiClient } from './apiClient';
import { EncounterResponse } from '../types';

export interface EncounterCreatePayload {
  patient_id: string;
  doctor_id: string;
  appointment_id?: string;
  chief_complaint: string;
  vitals?: Record<string, any>;
  observations?: string;
  assessment?: string;
  treatment_plan?: string;
  followup_notes?: string;
}

export const EncounterService = {
  async createEncounter(payload: EncounterCreatePayload): Promise<EncounterResponse> {
    return apiClient.post('/encounters/', payload);
  },

  async getPatientEncounters(patientId: string): Promise<EncounterResponse[]> {
    return apiClient.get(`/encounters/patient/${patientId}`);
  },
};
