/**
 * Appointment Management Service — Booking, Schedule Query, Cancellation
 */

import { apiClient } from './apiClient';
import { AppointmentResponse } from '../types';

export interface AppointmentBookPayload {
  doctor_id: string;
  clinic_id: string;
  department_id: string;
  scheduled_start: string; // ISO-8601 UTC
  scheduled_end: string;   // ISO-8601 UTC
  reason?: string;
}

export interface AppointmentCancelPayload {
  cancellation_reason: string;
}

export const AppointmentService = {
  async bookAppointment(payload: AppointmentBookPayload): Promise<AppointmentResponse> {
    return apiClient.post('/appointments/book', payload);
  },

  async getMyAppointments(date?: string): Promise<AppointmentResponse[]> {
    let url = '/appointments/my';
    if (date && date.trim()) {
      const params = new URLSearchParams();
      params.append('date', date.trim());
      params.append('tz_offset', String(new Date().getTimezoneOffset()));
      url += `?${params.toString()}`;
    }
    return apiClient.get(url);
  },

  async listAppointments(doctorId?: string, date?: string): Promise<AppointmentResponse[]> {
    let url = '/appointments/my';
    const params = new URLSearchParams();
    if (doctorId) params.append('doctor_id', doctorId);
    if (date && date.trim()) {
      params.append('date', date.trim());
      params.append('tz_offset', String(new Date().getTimezoneOffset()));
    }
    const qs = params.toString();
    if (qs) url += `?${qs}`;
    return apiClient.get(url);
  },

  async checkInAppointment(appointmentId: string, priority: string = 'NORMAL'): Promise<any> {
    return apiClient.post(`/appointments/${appointmentId}/check-in?priority=${priority}`);
  },

  async cancelAppointment(appointmentId: string, payload?: AppointmentCancelPayload): Promise<AppointmentResponse> {
    return apiClient.post(`/appointments/${appointmentId}/cancel`, payload || { cancellation_reason: 'Cancelled by clinic staff' });
  },
};
