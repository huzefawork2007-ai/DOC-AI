/**
 * Medical Document Upload & Download Utility — Direct S3/MinIO Pre-signed URL Pipeline
 */

import { apiClient } from './apiClient';
import { DocumentType, DocumentUploadUrlResponse, DocumentDownloadUrlResponse } from '../types';

export interface UploadResult {
  documentId: string;
  storageKey: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
}

export class UploadUtility {
  /**
   * Resolves storage URLs dynamically based on current window location
   * ensuring presigned URLs are reachable from localhost and any LAN IP.
   */
  public static resolveStorageUrl(rawUrl: string): string {
    if (!rawUrl || typeof window === 'undefined') return rawUrl;
    try {
      const parsed = new URL(rawUrl);
      if (parsed.port === '9000') {
        parsed.hostname = window.location.hostname;
        parsed.protocol = window.location.protocol;
        return parsed.toString();
      }
    } catch {
      // Return unchanged if URL parsing fails
    }
    return rawUrl;
  }

  /**
   * Computes the SHA-256 hex checksum of a browser File using the Web Crypto API.
   */
  public static async computeSha256(file: File): Promise<string> {
    const buffer = await file.arrayBuffer();
    const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  /**
   * Complete 3-step S3 Pre-signed Upload Flow:
   * 1. Compute SHA-256 checksum.
   * 2. Request short-lived pre-signed PUT URL from backend.
   * 3. Upload file directly to object storage (MinIO/S3).
   */
  public static async uploadMedicalDocument(
    file: File,
    patientId: string,
    documentType: DocumentType = 'OTHER'
  ): Promise<UploadResult> {
    // 1. Compute SHA-256
    const checksum = await this.computeSha256(file);

    // 2. Request pre-signed URL from backend
    const uploadMeta: DocumentUploadUrlResponse = await apiClient.post('/documents/upload-url', {
      patient_id: patientId,
      document_type: documentType,
      file_name: file.name,
      file_size: file.size,
      mime_type: file.type || 'application/octet-stream',
      checksum_sha256: checksum,
    });

    // 3. Upload file directly to S3 / MinIO via HTTP PUT using origin-resolved URL
    const targetUrl = this.resolveStorageUrl(uploadMeta.upload_url);
    const putResponse = await fetch(targetUrl, {
      method: 'PUT',
      headers: {
        'Content-Type': file.type || 'application/octet-stream',
      },
      body: file,
    });

    if (!putResponse.ok) {
      throw new Error(`Direct storage upload failed with status ${putResponse.status}`);
    }

    return {
      documentId: uploadMeta.document_id,
      storageKey: uploadMeta.storage_key,
      fileName: file.name,
      fileSize: file.size,
      mimeType: file.type,
    };
  }

  /**
   * Request an authorized, short-lived pre-signed GET download URL.
   */
  public static async getDownloadUrl(documentId: string): Promise<string> {
    const response: DocumentDownloadUrlResponse = await apiClient.get(`/documents/${documentId}/download-url`);
    return this.resolveStorageUrl(response.download_url);
  }
}
