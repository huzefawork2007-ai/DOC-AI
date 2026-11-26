# ROLE & PERMISSION MATRIX

## 1. Role Definitions & Hierarchy

| Role | System Scope | Target Dashboard | Default Seed User |
|---|---|---|---|
| **PATIENT** | Self-service appointments, check-in, live queue tracking, own medical records, document uploads, consent management | `/patient/dashboard` | `patient.john@gmail.com` |
| **DOCTOR** | Clinical consultations, live queue calling, vitals & SOAP notes entry, structured e-prescriptions, patient encounter history | `/doctor/dashboard` | `dr.house@clinic.com` |
| **STAFF** | Reception queue console, walk-in patient token generation, arrival check-in, patient flow management, queue skip/reinsert | `/staff/dashboard` | `staff.sarah@clinic.com` |
| **ADMIN** | System-wide clinic setup, department creation, doctor profiles, availability slot configuration, immutable security audit inspection | `/admin/dashboard` | `admin@clinic.com` |

---

## 2. Route & Endpoint Authorization Mapping

| Frontend Route | Allowed Roles | Backend API Endpoints Used | Backend Enforced Role |
|---|---|---|---|
| `/login` | Public | `POST /api/v1/auth/login` | Public |
| `/register` | Public | `POST /api/v1/auth/register` | Public |
| `/patient/dashboard` | PATIENT | `GET /api/v1/patients/me`, `GET /api/v1/appointments/my` | `PATIENT` |
| `/patient/doctors` | PATIENT, STAFF, ADMIN | `GET /api/v1/doctors/`, `GET /api/v1/clinics/` | Authenticated |
| `/patient/doctors/:id` | PATIENT, STAFF, ADMIN | `GET /api/v1/doctors/`, `POST /api/v1/appointments/book` | `PATIENT` (booking) |
| `/patient/appointments` | PATIENT | `GET /api/v1/appointments/my`, `POST /api/v1/appointments/{id}/cancel`, `POST /api/v1/queues/tokens` | `PATIENT` |
| `/patient/queue` | PATIENT | `GET /api/v1/queues/live/{clinic_id}/{doctor_id}`, `WS /api/v1/ws/queue/{c}/{d}` | Public / Authenticated |
| `/patient/records` | PATIENT | `GET /api/v1/encounters/patient/{patient_id}` | `PATIENT` (own records) |
| `/patient/documents` | PATIENT | `POST /api/v1/documents/upload-url`, `GET /api/v1/documents/{id}/download-url` | `PATIENT` |
| `/patient/profile` | PATIENT | `GET /api/v1/patients/me`, `PATCH /api/v1/patients/me` | `PATIENT` |
| `/doctor/dashboard` | DOCTOR | `GET /api/v1/appointments/my`, `GET /api/v1/queues/live/{clinic_id}/{doctor_id}` | `DOCTOR` |
| `/doctor/queue` | DOCTOR | `POST /api/v1/queues/call-next`, `POST /api/v1/queues/{id}/start-consultation`, `POST /api/v1/queues/{id}/skip`, `POST /api/v1/queues/{id}/reinsert` | `DOCTOR`, `STAFF` |
| `/doctor/consultation` | DOCTOR | `POST /api/v1/encounters/`, `POST /api/v1/prescriptions/`, `POST /api/v1/queues/{id}/complete` | `DOCTOR` |
| `/doctor/patients` | DOCTOR | `GET /api/v1/patients/{id}`, `GET /api/v1/encounters/patient/{patient_id}` | `DOCTOR`, `STAFF` |
| `/doctor/profile` | DOCTOR | `GET /api/v1/auth/me` | `DOCTOR` |
| `/staff/dashboard` | STAFF | `GET /api/v1/appointments/my`, `GET /api/v1/queues/live/{c}/{d}` | `STAFF` |
| `/staff/queue` | STAFF | `POST /api/v1/queues/call-next`, `POST /api/v1/queues/{id}/skip`, `POST /api/v1/queues/{id}/reinsert` | `STAFF`, `DOCTOR` |
| `/staff/walk-ins` | STAFF | `POST /api/v1/queues/tokens` | `STAFF`, `DOCTOR`, `ADMIN` |
| `/staff/appointments` | STAFF | `GET /api/v1/appointments/my`, `POST /api/v1/queues/tokens` | `STAFF` |
| `/staff/patients` | STAFF | `GET /api/v1/patients/{id}`, `POST /api/v1/auth/register` | `STAFF`, `ADMIN` |
| `/admin/dashboard` | ADMIN | `GET /api/v1/admin/audit-logs`, `GET /api/v1/doctors/`, `GET /api/v1/clinics/` | `ADMIN` |
| `/admin/doctors` | ADMIN | `POST /api/v1/doctors/`, `GET /api/v1/doctors/` | `ADMIN` |
| `/admin/staff` | ADMIN | `GET /api/v1/clinics/`, `POST /api/v1/auth/register` | `ADMIN` |
| `/admin/departments` | ADMIN | `POST /api/v1/clinics/departments`, `GET /api/v1/clinics/` | `ADMIN` |
| `/admin/availability` | ADMIN | `POST /api/v1/doctors/availability` | `ADMIN`, `DOCTOR`, `STAFF` |
| `/admin/audit` | ADMIN | `GET /api/v1/admin/audit-logs` | `ADMIN` |
| `/admin/settings` | ADMIN | `GET /health`, `GET /ready` | `ADMIN` |

---

## 3. Unauthorized Access Rejection Protocol

When an unauthenticated user attempts to access a protected route:
- Frontend redirects to `/login`.

When an authenticated user attempts to access a route beyond their role (e.g. `PATIENT` accessing `/admin/audit`):
- Frontend `ProtectedRoute` intercepts and renders the `Unauthorized Access` barrier.
- If an API request is made directly, Backend FastAPI dependency `require_roles(["ADMIN"])` rejects the request with HTTP 403 Forbidden:
  ```json
  {
    "error": {
      "code": "FORBIDDEN",
      "message": "User does not possess required role(s): ['ADMIN']",
      "request_id": "req_..."
    }
  }
  ```
