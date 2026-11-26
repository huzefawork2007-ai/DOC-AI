/**
 * Data Models & Schemas — Synchronized with FastAPI Backend Pydantic Schemas
 */

export type UserRole = 'PATIENT' | 'DOCTOR' | 'STAFF' | 'ADMIN' | 'patient' | 'doctor' | 'staff' | 'admin';

export interface ApiErrorObject {
  code: string;
  message: string;
  request_id?: string;
  details?: Record<string, any>;
  status_code?: number;
}

export interface UserResponse {
  id: string;
  email: string;
  role: UserRole;
  is_active: boolean;
  is_locked: boolean;
  created_at: string;
}

export interface TokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
}

// User Profile for Frontend UI state
export interface User {
  id: string;
  email: string;
  name: string;
  role: 'patient' | 'doctor' | 'staff' | 'admin';
  avatar?: string;
  phone?: string;
  dob?: string;
  specialty?: string;
}

// Clinic & Department
export interface ClinicResponse {
  id: string;
  name: string;
  address: string;
  phone: string;
  is_active: boolean;
  created_at: string;
}

export interface DepartmentResponse {
  id: string;
  clinic_id: string;
  name: string;
  code: string;
  is_active: boolean;
  created_at: string;
}

export interface Department {
  id: string;
  name: string;
  code: string;
  headDoctorName?: string;
  doctorsCount: number;
  status: 'active' | 'inactive';
}

// Doctor Practitioner
export interface DoctorResponse {
  id: string;
  user_id: string;
  clinic_id: string;
  department_id: string;
  full_name: string;
  license_number: string;
  specialization: string;
  consultation_fee: number;
  created_at: string;
}

export interface DoctorAvailabilityResponse {
  id: string;
  doctor_id: string;
  clinic_id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  slot_duration_minutes: number;
}

export interface Doctor {
  id: string;
  name: string;
  title: string;
  specialty: string;
  qualifications: string;
  experienceYears: number;
  rating: number;
  reviewsCount: number;
  bio: string;
  consultationFee: number;
  avatar: string;
  availableToday: boolean;
  nextAvailable: string;
  workingDays: string[];
  workingHours: string;
  phone: string;
  email: string;
  status: 'active' | 'inactive';
}

// Patient Profile
export interface PatientReportedHistoryResponse {
  id: string;
  patient_id: string;
  reported_condition?: string;
  reported_allergies?: string;
  reported_medications?: string;
  is_verified: boolean;
  verified_by_doctor_id?: string;
  created_at: string;
}

export interface PatientResponse {
  id: string;
  user_id: string;
  full_name: string;
  dob: string;
  gender: string;
  phone: string;
  blood_group?: string;
  emergency_contact_name?: string;
  emergency_contact_phone?: string;
  reported_histories?: PatientReportedHistoryResponse[];
  created_at: string;
}

export interface Patient {
  id: string;
  mrn: string;
  name: string;
  dob: string;
  gender: 'Male' | 'Female' | 'Other';
  phone: string;
  email: string;
  address: string;
  insurance: string;
  allergies: string[];
  currentSymptoms: string[];
  clinicalFindings: string[];
  status: 'normal' | 'urgent' | 'critical';
  avatar?: string;
}

// Appointments
export type AppointmentStatus =
  | 'REQUESTED'
  | 'CONFIRMED'
  | 'RESCHEDULED'
  | 'CANCELLED'
  | 'CHECKED_IN'
  | 'IN_QUEUE'
  | 'IN_CONSULTATION'
  | 'COMPLETED'
  | 'NO_SHOW'
  | 'BOOKED'
  | 'WAITING'
  | 'CALLED'
  | 'ARRIVED_LATE';

export interface AppointmentResponse {
  id: string;
  patient_id: string;
  doctor_id: string;
  clinic_id: string;
  department_id: string;
  scheduled_start: string;
  scheduled_end: string;
  status: AppointmentStatus;
  booking_source: string;
  reason?: string;
  cancellation_reason?: string;
  created_at: string;
}

export interface Appointment {
  id: string;
  patientId: string;
  patientName: string;
  patientAvatar?: string;
  patientDob?: string;
  doctorId: string;
  doctorName: string;
  doctorSpecialty: string;
  doctorAvatar?: string;
  date: string;
  time: string;
  consultationType: 'In-person' | 'Online';
  status: AppointmentStatus;
  token: string;
  createdAt: string;
  notes?: string;
  reason?: string;
}

// Queue
export type QueuePriority = 'NORMAL' | 'EMERGENCY' | 'VIP' | 'Routine' | 'Urgent' | 'Critical';

export type QueueStatus =
  | 'WAITING'
  | 'CALLED'
  | 'CALLING'
  | 'IN_CONSULTATION'
  | 'COMPLETED'
  | 'SKIPPED'
  | 'NO_SHOW'
  | 'LATE'
  | 'REINSERTED'
  | 'CANCELLED'
  | 'ARRIVED_LATE';

export interface QueueEntryResponse {
  id: string;
  clinic_id: string;
  department_id: string;
  doctor_id: string;
  patient_id: string;
  appointment_id?: string;
  queue_date: string;
  token_number: number;
  priority: QueuePriority;
  status: QueueStatus;
  checkin_at: string;
  called_at?: string;
  consultation_start_at?: string;
  consultation_end_at?: string;
}

export interface LiveQueueSummary {
  clinic_id: string;
  doctor_id: string;
  queue_date: string;
  total_waiting: number;
  currently_called?: QueueEntryResponse;
  currently_in_consultation?: QueueEntryResponse;
  average_wait_minutes: number;
  entries: QueueEntryResponse[];
}

export interface PatientActiveTokenResponse {
  appointment_id?: string;
  appointment_status?: string;
  doctor_id: string;
  doctor_name: string;
  clinic_id: string;
  clinic_name: string;
  department_id: string;
  department_name: string;
  specialization?: string;
  scheduled_start?: string;
  token_number?: number;
  queue_status?: string;
  priority?: string;
  checkin_at?: string;
  called_at?: string;
  consultation_start_at?: string;
  consultation_end_at?: string;
  patients_ahead: number;
}


export interface QueueEntry {
  id: string;
  appointmentId: string;
  token: string;
  patientId: string;
  patientName: string;
  patientDob: string;
  patientAvatar?: string;
  doctorId: string;
  doctorName: string;
  doctorAvatar?: string;
  doctorSpecialty: string;
  status: QueueStatus;
  waitTimeMinutes: number;
  priority: 'Routine' | 'Urgent' | 'Critical';
  arrivedAt: string;
  room?: string;
  type: 'Appointment' | 'Walk-in';
  symptoms?: string;
}

// Encounters & Prescriptions
export interface EncounterResponse {
  id: string;
  patient_id: string;
  doctor_id: string;
  appointment_id?: string;
  chief_complaint: string;
  vitals?: Record<string, any>;
  observations?: string;
  assessment?: string;
  treatment_plan?: string;
  followup_notes?: string;
  created_at: string;
}

export interface PrescriptionItemResponse {
  id: string;
  prescription_id: string;
  medication_name: string;
  dosage: string;
  route: string;
  frequency: string;
  duration_days: number;
  instructions?: string;
}

export interface PrescriptionResponse {
  id: string;
  encounter_id: string;
  patient_id: string;
  doctor_id: string;
  general_instructions?: string;
  created_at: string;
  items: PrescriptionItemResponse[];
}

export interface PrescriptionItem {
  medicine: string;
  dosage: string;
  frequency: string;
  duration: string;
  instructions?: string;
}

export interface MedicalRecord {
  id: string;
  patientId: string;
  patientName: string;
  doctorId: string;
  doctorName: string;
  doctorSpecialty?: string;
  date: string;
  type: 'CONSULTATION' | 'PRESCRIPTION' | 'LAB_REPORT';
  title: string;
  subtitle?: string;
  summary: string;
  vitals?: {
    bp?: string;
    heartRate?: string;
    temp?: string;
    spO2?: string;
    weight?: string;
  };
  symptoms?: string[];
  clinicalFindings?: string[];
  diagnosis?: string;
  treatmentPlan?: string;
  prescriptions?: PrescriptionItem[];
}

// Documents
export type DocumentType =
  | 'PRESCRIPTION'
  | 'LAB_REPORT'
  | 'RADIOLOGY_SCAN'
  | 'PATIENT_RECORD'
  | 'DISCHARGE_SUMMARY'
  | 'OTHER';

export interface DocumentUploadUrlResponse {
  document_id: string;
  upload_url: string;
  storage_key: string;
  expires_in: number;
}

export interface DocumentDownloadUrlResponse {
  document_id: string;
  download_url: string;
  expires_in: number;
}

export interface DocumentResponse {
  id: string;
  patient_id: string;
  uploaded_by_user_id: string;
  document_type: DocumentType;
  storage_key: string;
  file_name: string;
  file_size: number;
  mime_type: string;
  checksum_sha256: string;
  created_at: string;
}

export interface DocumentItem {
  id: string;
  patientId: string;
  name: string;
  category: 'Lab Result' | 'Imaging' | 'Insurance' | 'Clinical Summary' | 'Other';
  uploadedBy: 'PATIENT' | 'CLINICIAN';
  uploadedAt: string;
  size: string;
  verified: boolean;
  fileUrl?: string;
}

// Consent
export type ConsentScope = 'PRESCRIPTIONS' | 'LAB_REPORTS' | 'FULL_TIMELINE';
export type ConsentStatus = 'PENDING' | 'GRANTED' | 'DENIED' | 'REVOKED' | 'EXPIRED';

export interface ConsentResponse {
  id: string;
  patient_id: string;
  requester_user_id: string;
  data_scope: ConsentScope;
  status: ConsentStatus;
  reason?: string;
  expires_at?: string;
  granted_at?: string;
  revoked_at?: string;
  created_at: string;
}

// Audit & Administration
export interface AuditLogResponse {
  id: string;
  actor_id?: string;
  action: string;
  resource_type: string;
  resource_id?: string;
  status: string;
  ip_address?: string;
  metadata_json?: Record<string, any>;
  created_at: string;
}

export interface AuditLog {
  id: string;
  timestamp: string;
  actor: string;
  actorRole: string;
  action: string;
  resource: string;
  result: 'Success' | 'Failed';
  details?: string;
}

export interface StaffResponse {
  id: string;
  user_id: string;
  clinic_id: string;
  department_id?: string;
  full_name: string;
  employee_id: string;
  created_at: string;
}

export interface StaffCreatePayload {
  user_id: string;
  clinic_id: string;
  department_id?: string;
  full_name: string;
  employee_id: string;
}

export interface DoctorAvailabilityResponse {
  id: string;
  doctor_id: string;
  clinic_id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  slot_duration_minutes: number;
}

export interface DoctorAvailabilityCreatePayload {
  doctor_id: string;
  clinic_id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  slot_duration_minutes?: number;
}

export interface Staff {
  id: string;
  name: string;
  role: string;
  department: string;
  email: string;
  phone: string;
  status: 'active' | 'inactive';
}

export interface AvailabilityConfig {
  doctorId: string;
  workingDays: string[];
  workingHours: string;
  slotDurationMinutes: number;
}

export interface NotificationItem {
  id: string;
  userId?: string;
  role?: UserRole;
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  type: 'appointment' | 'queue' | 'report' | 'system' | 'prescription';
}
