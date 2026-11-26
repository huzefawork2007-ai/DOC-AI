/**
 * Clinic & Department Service — Multi-Facility & Specialty Management
 */

import { apiClient } from './apiClient';
import { ClinicResponse, DepartmentResponse, StaffResponse, StaffCreatePayload } from '../types';

export interface ClinicCreatePayload {
  name: string;
  address: string;
  phone: string;
}

export interface DepartmentCreatePayload {
  clinic_id: string;
  name: string;
  code: string;
}

export const ClinicService = {
  async listClinics(): Promise<ClinicResponse[]> {
    return apiClient.get('/clinics/');
  },

  async createClinic(payload: ClinicCreatePayload): Promise<ClinicResponse> {
    return apiClient.post('/clinics/', payload);
  },

  async listDepartments(clinicId?: string): Promise<DepartmentResponse[]> {
    if (clinicId) {
      return apiClient.get(`/clinics/${clinicId}/departments`);
    }
    return apiClient.get('/clinics/departments/all');
  },

  async createDepartment(payload: DepartmentCreatePayload): Promise<DepartmentResponse> {
    return apiClient.post('/clinics/departments', payload);
  },

  async createStaff(payload: StaffCreatePayload): Promise<StaffResponse> {
    return apiClient.post('/clinics/staff', payload);
  },

  async listStaff(clinicId?: string): Promise<StaffResponse[]> {
    const url = clinicId ? `/clinics/staff?clinic_id=${clinicId}` : '/clinics/staff';
    return apiClient.get(url);
  },
};
