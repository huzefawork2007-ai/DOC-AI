/**
 * Patient Management Service — Demographics, Self-Reported History, Profile Records
 */

import { apiClient } from './apiClient';
import { PatientResponse, PatientReportedHistoryResponse } from '../types';

export interface PatientUpdatePayload {
  full_name?: string;
  phone?: string;
  blood_group?: string;
  emergency_contact_name?: string;
  emergency_contact_phone?: string;
}

export interface PatientReportedHistoryPayload {
  reported_condition?: string;
  reported_allergies?: string;
  reported_medications?: string;
}

export const PatientService = {
  async getMyProfile(): Promise<PatientResponse> {
    return apiClient.get('/patients/me');
  },

  async updateMyProfile(data: PatientUpdatePayload): Promise<PatientResponse> {
    return apiClient.patch('/patients/me', data);
  },

  async addSelfReportedHistory(data: PatientReportedHistoryPayload): Promise<PatientReportedHistoryResponse> {
    return apiClient.post('/patients/me/history', data);
  },

  async getPatientById(patientId: string): Promise<PatientResponse> {
    return apiClient.get(`/patients/${patientId}`);
  },

  async listPatients(): Promise<PatientResponse[]> {
    return apiClient.get('/patients/');
  },
};
