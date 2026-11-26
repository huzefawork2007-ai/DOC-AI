# Database Design & Relational Specifications — Digital Clinic Operations

## 1. Overview & Data Modeling Guidelines

The database for the Digital Clinic Operations Platform is strictly implemented on **PostgreSQL 16+** using **SQLAlchemy 2.0 Async ORM** and managed via **Alembic** migrations.

### Core Architectural Rules:
1. **No SQLite Substitution**: PostgreSQL is the single source of truth for all schema design, migrations, integration tests, and concurrency testing.
2. **UUID Primary Keys**: Every entity primary key uses UUIDv4 (`uuid.uuid4()`).
3. **Timezone Awareness**: All timestamp fields use `TIMESTAMP WITH TIME ZONE` (`TIMESTAMPTZ`) stored explicitly in UTC.
4. **Cascade vs Restrict Deletion**:
   - `ON DELETE RESTRICT` for all clinical and legal entities (`Patient`, `Doctor`, `Appointment`, `Encounter`, `Prescription`, `AuditLog`, `ConsentRecord`). Prevents accidental loss of medical history.
   - `ON DELETE CASCADE` strictly for child composition entities owned exclusively by a parent (e.g. `PrescriptionItem` owned by `Prescription`, `UserSession` owned by `User`).
5. **Soft Deletion vs Immutability**:
   - Soft Delete (`is_active` boolean / `deleted_at` timestamp): Used for `User`, `Patient`, `Doctor`, `Staff`, `Clinic`, `Department`.
   - Immutable / Append-Only: `Encounter`, `Prescription`, `AuditLog`, `ConsentRecord`. Clinical records cannot be casually edited or deleted once finalized; corrections must be filed as addendums/new records.
6. **Patient-Reported vs Clinician-Verified Data Integrity**:
   - `PatientReportedHistory`: Stores self-reported allergies, past medical conditions, and lifestyle facts with `is_verified=False`.
   - `ClinicianVerifiedRecord`: Verified clinical facts linked to an `Encounter` and signed by `verified_by_doctor_id`. Ordinary patient profile update requests (`PATCH /api/v1/patients/me`) CANNOT overwrite clinician-verified medical facts.

---

## 2. Relational Schema & Entity Invariants

### Users & Sessions (`users`, `user_sessions`)
- Primary Key: `id` (UUID)
- Fields: `email` (UNIQUE, NOT NULL), `password_hash` (NOT NULL), `role` (ENUM: PATIENT, DOCTOR, STAFF, ADMIN), `is_active` (BOOLEAN), `is_locked` (BOOLEAN).
- Sessions (`user_sessions`): `session_id` (UUID, PK), `user_id` (FK -> users.id CASCADE), `refresh_token_hash` (NOT NULL), `session_version` (INT), `expires_at` (TIMESTAMPTZ), `revoked_at` (TIMESTAMPTZ, NULLABLE), `ip_address`, `user_agent`.

### Patients (`patients`, `patient_reported_histories`)
- Primary Key: `id` (UUID)
- Foreign Key: `user_id` (FK -> users.id RESTRICT, UNIQUE)
- Fields: `full_name`, `dob` (DATE), `gender`, `phone`, `emergency_contact_name`, `emergency_contact_phone`, `blood_group`.
- Patient-Reported History (`patient_reported_histories`): `id` (UUID), `patient_id` (FK -> patients.id RESTRICT), `reported_condition`, `reported_allergies`, `reported_medications`, `is_verified` (BOOLEAN DEFAULT FALSE), `verified_by_doctor_id` (FK -> doctors.id NULLABLE).

### Clinics & Availability (`clinics`, `departments`, `doctors`, `doctor_availabilities`)
- Doctor Availability (`doctor_availabilities`): `id` (UUID), `doctor_id` (FK -> doctors.id RESTRICT), `clinic_id` (FK -> clinics.id RESTRICT), `day_of_week` (INT 0-6), `start_time` (TIME), `end_time` (TIME), `slot_duration_minutes` (INT CHECK > 0).

### Appointments (`appointments`)
- Primary Key: `id` (UUID)
- Foreign Keys: `patient_id` (FK -> patients.id RESTRICT), `doctor_id` (FK -> doctors.id RESTRICT), `clinic_id` (FK -> clinics.id RESTRICT).
- Fields: `scheduled_start` (TIMESTAMPTZ), `scheduled_end` (TIMESTAMPTZ), `status` (ENUM: REQUESTED, CONFIRMED, RESCHEDULED, CANCELLED, CHECKED_IN, IN_QUEUE, IN_CONSULTATION, COMPLETED, NO_SHOW), `cancellation_reason`.
- Check Constraint: `CHECK (scheduled_end > scheduled_start)`
- Unique Index: `UNIQUE (doctor_id, scheduled_start)` WHERE status NOT IN ('CANCELLED', 'RESCHEDULED'). Prevents doctor double-booking.

### Queue Engine (`queues`, `queue_entries`)
- Primary Key: `id` (UUID)
- Foreign Keys: `clinic_id` (FK), `department_id` (FK), `doctor_id` (FK), `patient_id` (FK), `appointment_id` (FK NULLABLE).
- Fields: `queue_date` (DATE), `token_number` (INT CHECK > 0), `priority` (ENUM: NORMAL, EMERGENCY, VIP), `status` (ENUM: WAITING, CALLED, IN_CONSULTATION, COMPLETED, SKIPPED, NO_SHOW, LATE, REINSERTED, CANCELLED), `checkin_at` (TIMESTAMPTZ), `called_at` (TIMESTAMPTZ), `consultation_start_at` (TIMESTAMPTZ), `consultation_end_at` (TIMESTAMPTZ).
- Unique Constraint: `UNIQUE (clinic_id, department_id, doctor_id, queue_date, token_number)`. Ensures token numbers never duplicate within daily doctor queue.

### Encounters & Structured Prescriptions (`encounters`, `prescriptions`, `prescription_items`)
- Encounters (`encounters`): `id` (UUID), `patient_id` (FK RESTRICT), `doctor_id` (FK RESTRICT), `appointment_id` (FK NULLABLE RESTRICT), `chief_complaint` (TEXT), `vitals` (JSONB), `observations` (TEXT), `assessment` (TEXT), `treatment_plan` (TEXT), `created_at` (TIMESTAMPTZ). Immutable.
- Prescriptions (`prescriptions`): `id` (UUID), `encounter_id` (FK -> encounters.id RESTRICT UNIQUE), `patient_id` (FK), `doctor_id` (FK), `created_at` (TIMESTAMPTZ). Immutable.
- Prescription Items (`prescription_items`): `id` (UUID), `prescription_id` (FK -> prescriptions.id CASCADE), `medication_name` (NOT NULL), `dosage` (NOT NULL), `frequency` (NOT NULL), `duration_days` (INT CHECK > 0), `instructions`.

### Medical Documents (`medical_documents`)
- Primary Key: `id` (UUID)
- Foreign Keys: `patient_id` (FK RESTRICT), `uploaded_by_user_id` (FK RESTRICT).
- Fields: `document_type` (ENUM), `storage_key` (TEXT NOT NULL), `file_name` (TEXT), `file_size` (BIGINT CHECK > 0), `mime_type` (TEXT), `checksum_sha256` (TEXT NOT NULL), `created_at` (TIMESTAMPTZ).

### Patient Consent (`consent_records`)
- Primary Key: `id` (UUID)
- Foreign Keys: `patient_id` (FK RESTRICT), `requester_user_id` (FK RESTRICT).
- Fields: `data_scope` (ENUM: PRESCRIPTIONS, LAB_REPORTS, FULL_TIMELINE), `status` (ENUM: PENDING, GRANTED, DENIED, REVOKED, EXPIRED), `granted_at` (TIMESTAMPTZ), `expires_at` (TIMESTAMPTZ), `revoked_at` (TIMESTAMPTZ).

### Append-Only Audit Logs (`audit_logs`)
- Primary Key: `id` (UUID)
- Fields: `actor_id` (UUID NULLABLE), `action` (TEXT NOT NULL), `resource_type` (TEXT NOT NULL), `resource_id` (TEXT), `status` (TEXT NOT NULL), `ip_address` (TEXT), `metadata` (JSONB), `created_at` (TIMESTAMPTZ DEFAULT NOW()). Immutable.

---

## 3. Queue Concurrency Strategy

To prevent multi-staff race conditions (duplicate calls, double consultation starts, token collision):

1. **Token Generation**:
   Executed inside a PostgreSQL transaction locking the daily queue counter or selecting `MAX(token_number) FOR UPDATE` for `(clinic_id, department_id, doctor_id, queue_date)`.
2. **Call Next Patient**:
   Uses PostgreSQL atomic `UPDATE ... WHERE id = (SELECT id FROM queue_entries WHERE status = 'WAITING' ORDER BY priority DESC, token_number ASC FOR UPDATE SKIP LOCKED LIMIT 1) RETURNING *`.
   This guarantees two concurrent staff/doctor callers will never receive or transition the same patient.

---

## 4. Migration Strategy

- Schema migrations are handled strictly via **Alembic** (`alembic/`).
- Every migration must provide robust `upgrade()` and `downgrade()` methods.
- Database changes must be verified against real containerized PostgreSQL prior to merging code.
