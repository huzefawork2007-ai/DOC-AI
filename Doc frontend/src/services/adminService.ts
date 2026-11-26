/**
 * Admin & Auditing Service — System Audit Logs, Infrastructure Health
 */

import { apiClient } from './apiClient';
import { AuditLogResponse } from '../types';

export const AdminService = {
  async listAuditLogs(limit: number = 50, offset: number = 0): Promise<AuditLogResponse[]> {
    return apiClient.get(`/admin/audit-logs?limit=${limit}&offset=${offset}`);
  },

  async getHealth(): Promise<{ status: string; environment: string; version: string }> {
    // Health probe is at server root /health
    const rootUrl = apiClient.getBaseUrl().replace(/\/api\/v1\/?$/, '');
    return apiClient.get(`${rootUrl}/health`);
  },

  async getReadiness(): Promise<{ status: string; database: string }> {
    const rootUrl = apiClient.getBaseUrl().replace(/\/api\/v1\/?$/, '');
    return apiClient.get(`${rootUrl}/ready`);
  },
};
