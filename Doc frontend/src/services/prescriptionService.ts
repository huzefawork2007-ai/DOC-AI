/**
 * Structured Prescription Service — Medication Items, Dosages, Instructions
 */

import { apiClient } from './apiClient';
import { PrescriptionResponse } from '../types';

export interface PrescriptionItemPayload {
  medication_name: string;
  dosage: string;
  route?: string;
  frequency: string;
  duration_days: number;
  instructions?: string;
}

export interface PrescriptionCreatePayload {
  encounter_id: string;
  patient_id: string;
  doctor_id: string;
  general_instructions?: string;
  items: PrescriptionItemPayload[];
}

export const PrescriptionService = {
  async createPrescription(payload: PrescriptionCreatePayload): Promise<PrescriptionResponse> {
    return apiClient.post('/prescriptions/', payload);
  },

  async getPrescription(prescriptionId: string): Promise<PrescriptionResponse> {
    return apiClient.get(`/prescriptions/${prescriptionId}`);
  },
};
