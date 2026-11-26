# FULL-STACK INTEGRATION AUDIT

## 1. Executive Summary

This document presents a comprehensive full-stack integration audit of the **Digital Clinic Operations Platform** consisting of:
- **Backend**: FastAPI (Python 3.14 / SQLAlchemy 2.0 Async / PostgreSQL 16 / Redis 7 / Alembic / JWT + RBAC / Celery / WebSockets / S3-compatible storage) located in `/Users/huzefa/Downloads/Doc ai/doc ai backend/`.
- **Frontend**: Vite + React 19 + TypeScript + Tailwind CSS 4 + React Router v7 + Motion + Lucide React located in `/Users/huzefa/Downloads/Doc ai/Doc frontend/`.

The primary goal is to safely combine and integrate both codebases into a unified full-stack application where the frontend communicates with the real authoritative backend across all four user roles (**PATIENT**, **DOCTOR**, **STAFF**, **ADMIN**) with zero broken workflows and zero compromised security models.

---

## 2. Phase 1 — Repository Discovery & Inventory

### 2.1 Directory Structure
```
/Users/huzefa/Downloads/Doc ai/
├── doc ai backend/                     # Backend Application Root
│   ├── app/                            # Core FastAPI application package
│   │   ├── ai/                         # AI Gateway boundary & fallback models
│   │   ├── api/v1/                     # API v1 routers & endpoints
│   │   ├── core/                       # Config, database, security, dependencies
│   │   ├── integrations/               # S3/MinIO, ABDM/FHIR boundaries, Redis
│   │   ├── models/                     # SQLAlchemy 2.0 Async declarative models
│   │   ├── repositories/               # Data access repositories
│   │   ├── schemas/                    # Pydantic v2 validation models
│   │   ├── services/                   # Business logic services
│   │   └── main.py                     # FastAPI app factory & middleware
│   ├── migrations/                     # Alembic database migrations
│   ├── tests/                          # 29 Pytest test suites (Unit, API, Postgres)
│   ├── scripts/                        # Database inspection & maintenance scripts
│   ├── Dockerfile                      # Backend container definition
│   ├── docker-compose.yml              # Multi-container orchestration
│   ├── requirements.txt                # Python dependencies
│   ├── pyproject.toml                  # Project metadata
│   ├── .env / .env.example             # Backend environment configurations
│   └── *.md                            # Architectural & API documentation
│
└── Doc frontend/                       # Frontend Application Root
    ├── src/                            # React application source code
    │   ├── components/layout/          # AppShell & ProtectedRoute components
    │   ├── pages/                      # Role-segregated page views
    │   │   ├── admin/                  # Admin portal pages (Audit, Doctors, Staff, etc.)
    │   │   ├── auth/                   # Login, Register, Forgot Password
    │   │   ├── doctor/                 # Doctor consultation, queue, dashboard
    │   │   ├── patient/                # Patient booking, queue, records, documents
    │   │   ├── shared/                 # Notification center
    │   │   └── staff/                  # Reception queue console, walk-ins, check-in
    │   ├── services/                   # Data service & API communication layer
    │   ├── types.ts                    # TypeScript interface definitions
    │   ├── App.tsx                     # React Router routes definition
    │   ├── main.tsx                    # Application entry point
    │   └── index.css                   # Tailwind v4 styles & design tokens
    ├── package.json                    # Frontend dependencies & npm scripts
    ├── tsconfig.json                   # TypeScript compiler configuration
    ├── vite.config.ts                  # Vite build tool configuration
    └── .env.example                    # Frontend environment configurations
```

### 2.2 Configuration & Dependency Audit

| Area | Backend (`doc ai backend`) | Frontend (`Doc frontend`) | Status / Notes |
|---|---|---|---|
| **Runtime & Language** | Python 3.14, Uvicorn 0.52 | Node.js 24, TypeScript 5.8, React 19 | Verified working |
| **Database** | PostgreSQL 16 (Port 5433 host / 5432 container) | N/A | PostgreSQL running & schema migrated |
| **Caching & PubSub** | Redis 7 (Port 6379) | N/A | Redis running & healthy |
| **Object Storage** | MinIO / S3 on Port 9000 | Browser File API + Pre-signed S3 PUT/GET | Pre-signed upload & download URLs |
| **Build & Tooling** | `uv` / `pytest` / `alembic` | `vite` / `tsc` / `npm` | Verified baseline builds |
| **Docker Orchestration** | `docker-compose.yml` (backend: 8001, postgres: 5433, redis: 6379) | Runs outside container via `npm run dev` (Port 3000) | Validated docker architecture |

---

## 3. Phase 2 — Backend Architecture & Endpoint Inventory

The backend is built with strict role-based access control (RBAC), atomic database operations, and standardized response schemas.

### 3.1 Authentication & Security Model
- **Token Format**: JWT (HS256) signed with `SECRET_KEY`.
- **Token Lifecycles**:
  - `access_token`: Short-lived (15 minutes), contains `sub` (User UUID), `role` (`PATIENT|DOCTOR|STAFF|ADMIN`), `session_id`.
  - `refresh_token`: Long-lived (7 days), stored hashed in `user_sessions` table with automatic rotation and family-based theft detection (`TOKEN_THEFT_DETECTED`).
- **Account Protection**: Lockout after 5 consecutive failed login attempts for 15 minutes.
- **Audit Trail**: Append-only log recording all state-changing actions in `audit_logs` table.

### 3.2 Implemented Endpoints
1. **Auth (`/api/v1/auth`)**:
   - `POST /register` -> 201 UserResponse
   - `POST /login` -> 200 TokenResponse (`access_token`, `refresh_token`, `expires_in`)
   - `POST /refresh` -> 200 TokenResponse (Rotates token family)
   - `POST /logout` -> 204 No Content (Revokes session)
   - `GET /me` -> 200 UserResponse
2. **Patients (`/api/v1/patients`)**:
   - `GET /me` -> 200 PatientResponse (Patient role)
   - `PATCH /me` -> 200 PatientResponse (Patient demographics update)
   - `POST /me/history` -> 201 PatientReportedHistoryResponse
   - `GET /{patient_id}` -> 200 PatientResponse (Doctor/Staff/Admin)
3. **Clinics & Doctors (`/api/v1/clinics`, `/api/v1/doctors`)**:
   - `GET /clinics/` -> 200 List[ClinicResponse]
   - `POST /clinics/` -> 201 ClinicResponse (Admin)
   - `POST /clinics/departments` -> 201 DepartmentResponse (Admin)
   - `GET /doctors/` -> 200 List[DoctorResponse] (Supports `clinic_id`, `department_id`)
   - `POST /doctors/` -> 201 DoctorResponse (Admin)
   - `POST /doctors/availability` -> 201 DoctorAvailabilityResponse
4. **Appointments (`/api/v1/appointments`)**:
   - `POST /book` -> 201 AppointmentResponse (Double booking prevention)
   - `GET /my` -> 200 List[AppointmentResponse]
   - `POST /{id}/cancel` -> 200 AppointmentResponse
5. **Live Queue Engine (`/api/v1/queues`)**:
   - `POST /tokens` -> 201 QueueEntryResponse (Check-in & sequential token allocation)
   - `POST /call-next` -> 200 QueueEntryResponse (Atomic `FOR UPDATE SKIP LOCKED`)
   - `POST /{entry_id}/start-consultation` -> 200 QueueEntryResponse
   - `POST /{entry_id}/complete` -> 200 QueueEntryResponse
   - `POST /{entry_id}/skip` -> 200 QueueEntryResponse
   - `POST /{entry_id}/reinsert` -> 200 QueueEntryResponse
   - `GET /live/{clinic_id}/{doctor_id}` -> 200 LiveQueueSummary
6. **Realtime WebSockets (`/api/v1/ws`)**:
   - `WS /queue/{clinic_id}/{doctor_id}` -> Broadcasts `TOKEN_GENERATED`, `TOKEN_CALLED`, `CONSULTATION_STARTED`, `CONSULTATION_COMPLETED`.
7. **Encounters & Prescriptions (`/api/v1/encounters`, `/api/v1/prescriptions`)**:
   - `POST /encounters/` -> 201 EncounterResponse
   - `GET /encounters/patient/{patient_id}` -> 200 List[EncounterResponse]
   - `POST /prescriptions/` -> 201 PrescriptionResponse
   - `GET /prescriptions/{id}` -> 200 PrescriptionResponse
8. **Medical Documents (`/api/v1/documents`)**:
   - `POST /upload-url` -> 201 DocumentUploadUrlResponse (Pre-signed PUT URL + SHA-256 validation)
   - `GET /{id}/download-url` -> 200 DocumentDownloadUrlResponse (Pre-signed GET URL)
9. **Patient Consent (`/api/v1/consent`)**:
   - `POST /request` -> 201 ConsentResponse
   - `POST /{id}/grant` -> 200 ConsentResponse
   - `POST /{id}/revoke` -> 200 ConsentResponse
10. **Admin & Health (`/api/v1/admin`, `/health`, `/ready`)**:
    - `GET /admin/audit-logs` -> 200 List[AuditLogResponse]
    - `GET /health` -> 200 Health status
    - `GET /ready` -> 200 Readiness status

---

## 4. Phase 3 — Frontend Analysis

The frontend is a modern, responsive Single Page Application with dedicated views for all 4 roles.
- **Design System**: Tailored Slate/Indigo clinical theme with high contrast, glassmorphism accents, and responsive layout.
- **Current State Mechanism**: The existing frontend prototype stored state in browser `localStorage` using synchronous methods in `dataService.ts`.
- **Integration Target**: Transition `dataService.ts` to execute asynchronous HTTP requests against the real FastAPI backend via a centralized `apiClient` with token management, refresh token rotation, error interceptors, and fallback mock capabilities for demo ease if offline.

---

## 5. Phase 4 — API Contract Comparison Matrix

| Frontend Feature | Current Frontend Call | Target Backend Endpoint | Match Status | Action Required |
|---|---|---|---|---|
| **User Login** | `DataService.loginAsRole(role)` | `POST /api/v1/auth/login` | Mismatch | Connect real credentials login + token storage in memory/storage |
| **User Registration** | `DataService.loginAsRole('patient')` | `POST /api/v1/auth/register` | Mismatch | Send `email`, `password`, `full_name`, `role: "PATIENT"` |
| **Current User Profile** | `DataService.getCurrentUser()` | `GET /api/v1/auth/me` & `GET /api/v1/patients/me` | Mismatch | Fetch authenticated user and associated patient/doctor profile |
| **Doctor List** | `DataService.getDoctors()` | `GET /api/v1/doctors/` & `GET /api/v1/clinics/` | Mismatch | Adapt response schema (`id`, `full_name`, `specialization`, `consultation_fee`) |
| **Book Appointment** | `DataService.createAppointment(data)` | `POST /api/v1/appointments/book` | Mismatch | Send `doctor_id`, `clinic_id`, `department_id`, `scheduled_start`, `scheduled_end` |
| **Patient Appointments** | `DataService.getAppointments()` | `GET /api/v1/appointments/my` | Mismatch | Fetch user's appointment records and map status enums |
| **Cancel Appointment** | `DataService.updateAppointmentStatus(id, 'CANCELLED')` | `POST /api/v1/appointments/{id}/cancel` | Mismatch | Send `cancellation_reason` |
| **Patient Check-in / Token** | `DataService.checkInAppointment(id)` | `POST /api/v1/queues/tokens` | Mismatch | Submit `clinic_id`, `department_id`, `doctor_id`, `patient_id`, `appointment_id` |
| **Live Queue Monitor** | `DataService.getQueue()` | `GET /api/v1/queues/live/{clinic_id}/{doctor_id}` | Mismatch | Fetch live summary and connect to WebSocket `ws://localhost:8001/api/v1/ws/queue/{c}/{d}` |
| **Call Next Patient** | `DataService.callNextQueueToken()` | `POST /api/v1/queues/call-next` | Mismatch | Send `clinic_id`, `department_id`, `doctor_id` |
| **Start Consultation** | `DataService.updateQueueStatus(id, 'IN_CONSULTATION')` | `POST /api/v1/queues/{entry_id}/start-consultation` | Mismatch | Call endpoint with queue entry UUID |
| **Complete Consultation** | `DataService.addConsultationRecord(...)` | `POST /api/v1/encounters/` + `POST /api/v1/prescriptions/` + `POST /api/v1/queues/{id}/complete` | Mismatch | Chain encounter creation, prescription creation, and queue completion |
| **Patient Medical Records** | `DataService.getMedicalRecords(id)` | `GET /api/v1/encounters/patient/{patient_id}` | Mismatch | Fetch encounter history and linked prescriptions |
| **Upload Document** | `DataService.uploadDocument(...)` | `POST /api/v1/documents/upload-url` + S3 PUT | Mismatch | Compute SHA-256, request pre-signed upload URL, PUT file to S3/backend |
| **Download Document** | `doc.fileUrl` | `GET /api/v1/documents/{id}/download-url` | Mismatch | Fetch pre-signed download link |
| **Admin Audit Logs** | `DataService.getAuditLogs()` | `GET /api/v1/admin/audit-logs` | Mismatch | Fetch real immutable audit records with pagination |
| **Admin Clinic/Doctor Config** | `DataService.addDoctor(...)` | `POST /api/v1/doctors/` & `POST /api/v1/clinics/` | Mismatch | Wire admin creation forms to backend |

---

## 6. Phase 5 & 6 — Authentication & Role Verification

- Role string normalization: Backend uses uppercase enums (`"PATIENT"`, `"DOCTOR"`, `"STAFF"`, `"ADMIN"`), frontend normalizes seamlessly.
- Authorization stays backend-authoritative: Frontend `ProtectedRoute` checks active role, while backend dependencies (`require_roles(...)`) enforce HTTP 401/403.
- Demo Account Matrix (Pre-seeded in DB):
  - **Patient**: `patient.john@gmail.com` / `PatientPassword123!`
  - **Doctor**: `dr.house@clinic.com` / `HousePassword123!`
  - **Staff**: `staff.sarah@clinic.com` / `StaffPassword123!`
  - **Admin**: `admin@clinic.com` / `AdminPassword123!`
