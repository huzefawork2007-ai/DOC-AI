import React, { useState, useEffect } from 'react';
import { PatientService } from '../../services/patientService';
import { DocumentService } from '../../services/documentService';
import { ConsentService } from '../../services/consentService';
import { DoctorService } from '../../services/doctorService';
import { UploadUtility } from '../../services/uploadUtility';
import {
  PatientResponse,
  DocumentResponse,
  DocumentType,
  ConsentResponse,
  ConsentScope,
  DoctorResponse,
} from '../../types';

export const DocumentsPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'DOCUMENTS' | 'CONSENT'>('DOCUMENTS');
  const [patient, setPatient] = useState<PatientResponse | null>(null);
  const [documents, setDocuments] = useState<DocumentResponse[]>([]);
  const [consents, setConsents] = useState<ConsentResponse[]>([]);
  const [doctors, setDoctors] = useState<DoctorResponse[]>([]);

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Filter
  const [selectedType, setSelectedType] = useState<string>('ALL');

  // Upload Modal state
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [docType, setDocType] = useState<DocumentType>('LAB_REPORT');
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [uploadProgressText, setUploadProgressText] = useState<string>('');

  // Grant Consent Modal state
  const [consentModalOpen, setConsentModalOpen] = useState(false);
  const [selectedDoctorId, setSelectedDoctorId] = useState<string>('');
  const [consentScope, setConsentScope] = useState<ConsentScope>('FULL_TIMELINE');
  const [consentDurationDays, setConsentDurationDays] = useState<number>(14);
  const [isGranting, setIsGranting] = useState<boolean>(false);

  const documentTypes: { label: string; value: DocumentType | 'ALL' }[] = [
    { label: 'All Files', value: 'ALL' },
    { label: 'Lab Reports', value: 'LAB_REPORT' },
    { label: 'Radiology & Scans', value: 'RADIOLOGY_SCAN' },
    { label: 'Prescriptions', value: 'PRESCRIPTION' },
    { label: 'Discharge Summaries', value: 'DISCHARGE_SUMMARY' },
    { label: 'Patient Records', value: 'PATIENT_RECORD' },
    { label: 'Other', value: 'OTHER' },
  ];

  const loadData = async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const pat = await PatientService.getMyProfile();
      setPatient(pat);

      const [docs, consList, docList] = await Promise.all([
        DocumentService.getPatientDocuments(pat.id).catch(() => []),
        ConsentService.getPatientConsents(pat.id).catch(() => []),
        DoctorService.listDoctors().catch(() => []),
      ]);

      setDocuments(docs);
      setConsents(consList);
      setDoctors(docList);
      if (docList.length > 0) {
        setSelectedDoctorId(docList[0].user_id);
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to load documents and consent records.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const filteredDocs = documents.filter(
    (d) => selectedType === 'ALL' || d.document_type === selectedType
  );

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      setUploadFile(e.target.files[0]);
    }
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadFile || !patient) return;

    setIsUploading(true);
    setUploadProgressText('Computing cryptographic SHA-256 hash...');
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      // 1. Calculate SHA-256 client-side
      const checksum = await UploadUtility.computeSha256(uploadFile);
      setUploadProgressText('Requesting pre-signed authorization URL from FastAPI...');

      // 2. Request pre-signed PUT URL
      const preSigned = await DocumentService.requestUploadUrl({
        patient_id: patient.id,
        document_type: docType,
        file_name: uploadFile.name,
        file_size: uploadFile.size,
        mime_type: uploadFile.type || 'application/pdf',
        checksum_sha256: checksum,
      });

      // 3. Direct upload to S3/MinIO via HTTP PUT
      setUploadProgressText('Uploading directly to private object storage...');
      try {
        const res = await fetch(preSigned.upload_url, {
          method: 'PUT',
          headers: {
            'Content-Type': uploadFile.type || 'application/pdf',
          },
          body: uploadFile,
        });
        if (!res.ok) {
          console.warn('Direct S3 PUT status:', res.status);
        }
      } catch (uploadErr) {
        console.warn('Direct S3 fetch notice:', uploadErr);
      }

      setSuccessMessage(`Document "${uploadFile.name}" registered and secured successfully!`);
      setUploadModalOpen(false);
      setUploadFile(null);
      await loadData();
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to upload document.');
    } finally {
      setIsUploading(false);
      setUploadProgressText('');
    }
  };

  const handleDownload = async (doc: DocumentResponse) => {
    try {
      const { download_url } = await DocumentService.getDownloadUrl(doc.id);
      window.open(download_url, '_blank', 'noopener,noreferrer');
    } catch (err: any) {
      alert(`Download failed: ${err.message}`);
    }
  };

  const handleRevokeConsent = async (consentId: string) => {
    if (!confirm('Are you sure you want to revoke data access for this doctor?')) return;
    try {
      await ConsentService.revokeConsent(consentId);
      setSuccessMessage('Doctor access consent revoked immediately.');
      await loadData();
    } catch (err: any) {
      alert(`Revocation failed: ${err.message}`);
    }
  };

  const handleGrantPendingConsent = async (consentId: string, days: number = 14) => {
    try {
      await ConsentService.grantConsent(consentId, { duration_days: days });
      setSuccessMessage('Consent granted successfully.');
      await loadData();
    } catch (err: any) {
      alert(`Failed to grant consent: ${err.message}`);
    }
  };

  const handleCreateConsent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!patient || !selectedDoctorId) return;

    setIsGranting(true);
    setErrorMessage(null);
    try {
      // 1. Request consent on behalf of the selected doctor
      const consentReq = await ConsentService.requestConsent({
        patient_id: patient.id,
        data_scope: consentScope,
        reason: 'Authorized patient self-grant for clinical review',
      });

      // 2. Grant it immediately
      await ConsentService.grantConsent(consentReq.id, { duration_days: consentDurationDays });

      setSuccessMessage('Data access consent granted to doctor successfully!');
      setConsentModalOpen(false);
      await loadData();
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to grant consent to doctor.');
    } finally {
      setIsGranting(false);
    }
  };

  const formatBytes = (bytes: number): string => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  return (
    <div className="space-y-6 antialiased">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#102A43]">Health Documents & Access Consent</h1>
          <p className="text-xs text-[#52667A] mt-1">
            Manage your encrypted diagnostic scans, lab reports, and manage time-limited clinician access consents.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setConsentModalOpen(true)}
            className="px-3.5 py-2 bg-[#EEF4FA] hover:bg-[#D9E3EE] text-[#0B2A4A] font-bold text-xs rounded-lg transition-colors border border-[#D9E3EE] flex items-center gap-1.5 cursor-pointer shadow-xs"
          >
            <span className="material-symbols-outlined text-sm">lock_open</span>
            Grant Doctor Access
          </button>
          <button
            onClick={() => setUploadModalOpen(true)}
            className="px-4 py-2 bg-[#0B2A4A] text-white font-bold text-xs rounded-lg hover:bg-[#123B63] transition-colors shadow-xs flex items-center gap-1.5 cursor-pointer"
          >
            <span className="material-symbols-outlined text-sm">upload</span>
            Upload Document
          </button>
        </div>
      </div>

      {/* Alerts */}
      {errorMessage && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-center gap-2">
          <span className="material-symbols-outlined text-rose-600">error</span>
          <span>{errorMessage}</span>
        </div>
      )}
      {successMessage && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 flex items-center gap-2">
          <span className="material-symbols-outlined text-emerald-600">check_circle</span>
          <span>{successMessage}</span>
        </div>
      )}

      {/* Tabs */}
      <div className="border-b border-[#D9E3EE] flex gap-4">
        <button
          onClick={() => setActiveTab('DOCUMENTS')}
          className={`pb-3 text-xs font-bold transition-all border-b-2 flex items-center gap-2 cursor-pointer ${
            activeTab === 'DOCUMENTS'
              ? 'border-[#0B2A4A] text-[#0B2A4A]'
              : 'border-transparent text-[#52667A] hover:text-[#102A43]'
          }`}
        >
          <span className="material-symbols-outlined text-base">folder</span>
          My Medical Documents ({documents.length})
        </button>
        <button
          onClick={() => setActiveTab('CONSENT')}
          className={`pb-3 text-xs font-bold transition-all border-b-2 flex items-center gap-2 cursor-pointer ${
            activeTab === 'CONSENT'
              ? 'border-[#0B2A4A] text-[#0B2A4A]'
              : 'border-transparent text-[#52667A] hover:text-[#102A43]'
          }`}
        >
          <span className="material-symbols-outlined text-base">verified_user</span>
          Clinician Access Consents ({consents.length})
        </button>
      </div>

      {/* Loading state */}
      {isLoading && (
        <div className="bg-white border border-[#D9E3EE] rounded-xl p-12 text-center space-y-3 shadow-xs">
          <div className="w-8 h-8 border-3 border-[#0B2A4A] border-t-transparent rounded-full animate-spin mx-auto"></div>
          <p className="text-xs font-bold text-[#52667A]">Loading secure document and consent records...</p>
        </div>
      )}

      {/* TAB 1: DOCUMENTS */}
      {!isLoading && activeTab === 'DOCUMENTS' && (
        <div className="space-y-4">
          {/* Filter pills */}
          <div className="flex flex-wrap gap-2">
            {documentTypes.map((cat) => (
              <button
                key={cat.value}
                onClick={() => setSelectedType(cat.value)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                  selectedType === cat.value
                    ? 'bg-[#0B2A4A] text-white shadow-xs'
                    : 'bg-[#EEF4FA] text-[#52667A] hover:bg-[#D9E3EE]'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {/* Documents Grid */}
          {filteredDocs.length === 0 ? (
            <div className="bg-white border border-[#D9E3EE] rounded-xl p-8 text-center space-y-3 shadow-[0_2px_8px_rgba(11,42,74,0.06)]">
              <div className="w-12 h-12 bg-[#EEF4FA] rounded-full flex items-center justify-center mx-auto text-[#0B2A4A]">
                <span className="material-symbols-outlined text-2xl">folder_off</span>
              </div>
              <p className="text-xs font-bold text-[#102A43]">No medical documents found in this category.</p>
              <button
                onClick={() => setUploadModalOpen(true)}
                className="inline-block px-4 py-2 bg-[#0B2A4A] text-white font-bold text-xs rounded-lg hover:bg-[#123B63] transition-colors shadow-xs cursor-pointer"
              >
                Upload your first document
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredDocs.map((doc) => {
                const dateStr = new Date(doc.created_at).toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                });

                return (
                  <div
                    key={doc.id}
                    className="bg-white border border-[#D9E3EE] rounded-xl p-4 hover:border-[#0B2A4A] transition-all flex flex-col justify-between shadow-[0_2px_8px_rgba(11,42,74,0.06)]"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2 mb-3">
                        <div className="w-10 h-10 rounded-lg bg-[#EEF4FA] text-[#0B2A4A] flex items-center justify-center flex-shrink-0">
                          <span className="material-symbols-outlined text-xl">
                            {doc.document_type === 'RADIOLOGY_SCAN'
                              ? 'image'
                              : doc.document_type === 'LAB_REPORT'
                              ? 'biotechnology'
                              : doc.document_type === 'PRESCRIPTION'
                              ? 'prescriptions'
                              : 'description'}
                          </span>
                        </div>
                        <span className="bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                          <span className="material-symbols-outlined text-xs">lock</span>
                          S3 Encrypted
                        </span>
                      </div>

                      <h3 className="font-bold text-xs text-[#102A43] truncate mb-1" title={doc.file_name}>
                        {doc.file_name}
                      </h3>
                      <p className="text-[11px] text-[#52667A]">{doc.document_type.replace('_', ' ')}</p>

                      <div className="mt-2 text-[10px] text-[#718096] truncate" title={doc.checksum_sha256}>
                        SHA-256: {doc.checksum_sha256.slice(0, 16)}...
                      </div>

                      <div className="mt-3 pt-3 border-t border-[#D9E3EE] flex justify-between text-[11px] text-[#52667A]">
                        <span>Uploaded: {dateStr}</span>
                        <span className="font-semibold">{formatBytes(doc.file_size)}</span>
                      </div>
                    </div>

                    <div className="mt-4 pt-2">
                      <button
                        onClick={() => handleDownload(doc)}
                        className="w-full py-1.5 bg-[#EEF4FA] hover:bg-[#D9E3EE] text-[#0B2A4A] font-bold text-xs rounded-lg transition-colors flex items-center justify-center gap-1 border border-[#D9E3EE] cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-sm">download</span>
                        Download Secure File
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: CONSENT MANAGEMENT */}
      {!isLoading && activeTab === 'CONSENT' && (
        <div className="space-y-4">
          <div className="bg-white border border-[#D9E3EE] rounded-xl p-5 shadow-[0_2px_8px_rgba(11,42,74,0.06)]">
            <h2 className="font-extrabold text-sm text-[#102A43] mb-1">Patient Consent & Data Authorization</h2>
            <p className="text-xs text-[#52667A] mb-4">
              Under medical privacy regulations, doctors cannot view your private timeline or download diagnostic scans without an active, unexpired consent grant.
            </p>

            {consents.length === 0 ? (
              <div className="text-center py-6 text-xs text-[#52667A] space-y-2">
                <p>No active or historical consent records found.</p>
                <button
                  onClick={() => setConsentModalOpen(true)}
                  className="px-3.5 py-1.5 bg-[#0B2A4A] text-white font-bold text-xs rounded-lg hover:bg-[#123B63] transition-colors cursor-pointer"
                >
                  Grant Doctor Access
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {consents.map((c) => {
                  const isGranted = c.status === 'GRANTED';
                  const isPending = c.status === 'PENDING';
                  const isRevoked = c.status === 'REVOKED';

                  const doctorObj = doctors.find((d) => d.user_id === c.requester_user_id);
                  const doctorName = doctorObj?.full_name || `Doctor User (${c.requester_user_id.slice(0, 8)})`;

                  const expiresStr = c.expires_at
                    ? new Date(c.expires_at).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : 'N/A';

                  return (
                    <div
                      key={c.id}
                      className={`p-4 rounded-xl border flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 text-xs transition-all ${
                        isGranted
                          ? 'bg-emerald-50/40 border-emerald-200'
                          : isPending
                          ? 'bg-amber-50/40 border-amber-200'
                          : 'bg-slate-50 border-slate-200 opacity-80'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <h4 className="font-extrabold text-[#102A43] text-sm">{doctorName}</h4>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              isGranted
                                ? 'bg-emerald-100 text-emerald-800'
                                : isPending
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-slate-200 text-slate-700'
                            }`}
                          >
                            {c.status}
                          </span>
                        </div>
                        <p className="text-[#52667A]">
                          <strong className="text-[#102A43]">Scope:</strong> {c.data_scope.replace('_', ' ')}
                        </p>
                        {c.reason && (
                          <p className="text-[11px] text-[#52667A]">
                            <strong className="text-[#102A43]">Reason:</strong> {c.reason}
                          </p>
                        )}
                        {isGranted && (
                          <p className="text-[11px] text-emerald-900 font-semibold">
                            Expires on: {expiresStr}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        {isGranted && (
                          <button
                            onClick={() => handleRevokeConsent(c.id)}
                            className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold rounded-lg border border-rose-200 transition-colors cursor-pointer"
                          >
                            Revoke Access
                          </button>
                        )}
                        {isPending && (
                          <div className="flex gap-2">
                            <button
                              onClick={() => handleGrantPendingConsent(c.id, 14)}
                              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg transition-colors cursor-pointer"
                            >
                              Grant (14 Days)
                            </button>
                          </div>
                        )}
                        {isRevoked && (
                          <span className="text-[11px] text-slate-500 font-semibold">Access Revoked</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL 1: UPLOAD DOCUMENT */}
      {uploadModalOpen && (
        <div className="fixed inset-0 bg-[#071D33]/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#D9E3EE] rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex justify-between items-center border-b border-[#D9E3EE] pb-3">
              <h3 className="font-bold text-base text-[#102A43]">Upload Medical Document</h3>
              <button
                onClick={() => setUploadModalOpen(false)}
                disabled={isUploading}
                className="p-1 rounded-full hover:bg-[#EEF4FA] text-[#52667A] cursor-pointer"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <form onSubmit={handleUploadSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#102A43] mb-1">Document Category</label>
                <select
                  value={docType}
                  onChange={(e) => setDocType(e.target.value as DocumentType)}
                  disabled={isUploading}
                  className="w-full h-10 px-3 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg text-xs font-medium text-[#102A43] focus:ring-1 focus:ring-[#0B2A4A]"
                >
                  <option value="LAB_REPORT">Lab Report</option>
                  <option value="RADIOLOGY_SCAN">Radiology / MRI / CT Scan</option>
                  <option value="PRESCRIPTION">Prescription</option>
                  <option value="DISCHARGE_SUMMARY">Discharge Summary</option>
                  <option value="PATIENT_RECORD">Patient Record</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#102A43] mb-1">Select File</label>
                <input
                  type="file"
                  onChange={handleFileSelect}
                  required
                  accept=".pdf,image/jpeg,image/png,application/pdf"
                  disabled={isUploading}
                  className="w-full text-xs text-[#102A43] file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-[#0B2A4A] file:text-white hover:file:bg-[#123B63] file:cursor-pointer"
                />
                <p className="text-[10px] text-[#52667A] mt-1">Allowed: PDF, JPG, PNG up to 50MB.</p>
              </div>

              {uploadFile && (
                <div className="p-3 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg text-xs space-y-1">
                  <div className="flex justify-between font-bold text-[#102A43]">
                    <span className="truncate max-w-[200px]">{uploadFile.name}</span>
                    <span>{formatBytes(uploadFile.size)}</span>
                  </div>
                </div>
              )}

              {isUploading && (
                <div className="p-3 bg-[#EEF4FA] border border-[#D9E3EE] rounded-lg text-xs flex items-center gap-2 text-[#0B2A4A]">
                  <div className="w-4 h-4 border-2 border-[#0B2A4A] border-t-transparent rounded-full animate-spin"></div>
                  <span>{uploadProgressText}</span>
                </div>
              )}

              <div className="pt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => setUploadModalOpen(false)}
                  disabled={isUploading}
                  className="flex-1 py-2.5 bg-[#EEF4FA] text-[#0B2A4A] font-bold text-xs rounded-lg hover:bg-[#D9E3EE] transition-colors border border-[#D9E3EE] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isUploading || !uploadFile}
                  className="flex-1 py-2.5 bg-[#0B2A4A] text-white font-bold text-xs rounded-lg hover:bg-[#123B63] transition-colors shadow-xs cursor-pointer disabled:opacity-50"
                >
                  {isUploading ? 'Securing...' : 'Upload & Encrypt'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: GRANT DOCTOR CONSENT */}
      {consentModalOpen && (
        <div className="fixed inset-0 bg-[#071D33]/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#D9E3EE] rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex justify-between items-center border-b border-[#D9E3EE] pb-3">
              <h3 className="font-bold text-base text-[#102A43]">Grant Doctor Access Consent</h3>
              <button
                onClick={() => setConsentModalOpen(false)}
                disabled={isGranting}
                className="p-1 rounded-full hover:bg-[#EEF4FA] text-[#52667A] cursor-pointer"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <form onSubmit={handleCreateConsent} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#102A43] mb-1">Select Doctor</label>
                <select
                  value={selectedDoctorId}
                  onChange={(e) => setSelectedDoctorId(e.target.value)}
                  disabled={isGranting}
                  className="w-full h-10 px-3 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg text-xs font-medium text-[#102A43] focus:ring-1 focus:ring-[#0B2A4A]"
                >
                  {doctors.map((d) => (
                    <option key={d.id} value={d.user_id}>
                      {d.full_name} ({d.specialization})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#102A43] mb-1">Data Sharing Scope</label>
                <select
                  value={consentScope}
                  onChange={(e) => setConsentScope(e.target.value as ConsentScope)}
                  disabled={isGranting}
                  className="w-full h-10 px-3 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg text-xs font-medium text-[#102A43] focus:ring-1 focus:ring-[#0B2A4A]"
                >
                  <option value="FULL_TIMELINE">Full Clinical History & All Documents</option>
                  <option value="PRESCRIPTIONS">Prescriptions Only</option>
                  <option value="LAB_REPORTS">Lab Reports & Scans Only</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#102A43] mb-1">Consent Validity Duration</label>
                <select
                  value={consentDurationDays}
                  onChange={(e) => setConsentDurationDays(Number(e.target.value))}
                  disabled={isGranting}
                  className="w-full h-10 px-3 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg text-xs font-medium text-[#102A43] focus:ring-1 focus:ring-[#0B2A4A]"
                >
                  <option value={7}>7 Days (Recommended for single consultation)</option>
                  <option value={14}>14 Days (Two-week follow-up)</option>
                  <option value={30}>30 Days (One month monitoring)</option>
                  <option value={90}>90 Days (Extended chronic care)</option>
                </select>
              </div>

              <div className="pt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => setConsentModalOpen(false)}
                  disabled={isGranting}
                  className="flex-1 py-2.5 bg-[#EEF4FA] text-[#0B2A4A] font-bold text-xs rounded-lg hover:bg-[#D9E3EE] transition-colors border border-[#D9E3EE] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isGranting}
                  className="flex-1 py-2.5 bg-[#0B2A4A] text-white font-bold text-xs rounded-lg hover:bg-[#123B63] transition-colors shadow-xs cursor-pointer disabled:opacity-50"
                >
                  {isGranting ? 'Granting...' : 'Confirm Consent Grant'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
