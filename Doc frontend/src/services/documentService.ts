/**
 * Medical Document Service — Pre-signed S3 Upload Authorization & Secure Downloads
 */

import { apiClient } from './apiClient';
import { UploadUtility, UploadResult } from './uploadUtility';
import { DocumentType, DocumentUploadUrlResponse, DocumentDownloadUrlResponse, DocumentResponse } from '../types';

export interface DocumentUploadRequestPayload {
  patient_id: string;
  document_type?: DocumentType;
  file_name: string;
  file_size: number;
  mime_type: string;
  checksum_sha256: string;
}

export const DocumentService = {
  async requestUploadUrl(payload: DocumentUploadRequestPayload): Promise<DocumentUploadUrlResponse> {
    return apiClient.post('/documents/upload-url', payload);
  },

  async getDownloadUrl(documentId: string): Promise<DocumentDownloadUrlResponse> {
    return apiClient.get(`/documents/${documentId}/download-url`);
  },

  async getPatientDocuments(patientId: string): Promise<DocumentResponse[]> {
    return apiClient.get(`/documents/patient/${patientId}`);
  },

  async uploadFile(file: File, patientId: string, documentType?: DocumentType): Promise<UploadResult> {
    return UploadUtility.uploadMedicalDocument(file, patientId, documentType);
  },
};
