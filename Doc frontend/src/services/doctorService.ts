/**
 * Doctor Practitioner Service — Doctor Directory, Registration, Working Availability
 */

import { apiClient } from './apiClient';
import { DoctorResponse, DoctorAvailabilityResponse, UserResponse } from '../types';

export interface DoctorCreatePayload {
  user_id?: string;
  email?: string;
  password?: string;
  clinic_id: string;
  department_id: string;
  full_name: string;
  license_number: string;
  specialization: string;
  consultation_fee: number;
}

export interface DoctorAvailabilityPayload {
  doctor_id: string;
  clinic_id: string;
  day_of_week: number;
  start_time: string; // HH:MM:SS
  end_time: string;   // HH:MM:SS
  slot_duration_minutes: number;
}

export const DoctorService = {
  async listDoctors(clinicId?: string, departmentId?: string): Promise<DoctorResponse[]> {
    const params = new URLSearchParams();
    if (clinicId) params.append('clinic_id', clinicId);
    if (departmentId) params.append('department_id', departmentId);
    const query = params.toString();
    return apiClient.get(`/doctors/${query ? `?${query}` : ''}`);
  },

  async listUnassignedDoctorUsers(): Promise<UserResponse[]> {
    return apiClient.get('/doctors/unassigned-users');
  },

  async registerDoctor(payload: DoctorCreatePayload): Promise<DoctorResponse> {
    return apiClient.post('/doctors/', payload);
  },

  async setAvailability(payload: DoctorAvailabilityPayload): Promise<DoctorAvailabilityResponse> {
    return apiClient.post('/doctors/availability', payload);
  },

  async getDoctorAvailability(doctorId: string): Promise<DoctorAvailabilityResponse[]> {
    return apiClient.get(`/doctors/${doctorId}/availability`);
  },

  async listAllAvailabilities(): Promise<DoctorAvailabilityResponse[]> {
    return apiClient.get('/doctors/availability/all');
  },
};
