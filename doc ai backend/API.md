# API Specification & Router Documentation — Digital Clinic Backend

## 1. Overview & Conventions

All endpoints are versioned under `/api/v1/`.

### Standards:
- **Format**: JSON requests and responses.
- **Authentication**: Bearer Token header (`Authorization: Bearer <JWT>`).
- **Response Schemas**: Strict Pydantic models.
- **Error Response Structure**:
  ```json
  {
    "error": {
      "code": "APPOINTMENT_NOT_AVAILABLE",
      "message": "The requested appointment slot is no longer available.",
      "request_id": "req_8f93a102c4b8"
    }
  }
  ```

---

## 2. API Route Summary

### Authentication (`/api/v1/auth`)
- `POST /register`: Register user (Patient / Staff / Doctor)
- `POST /login`: Authenticate credentials, return JWT access + refresh tokens
- `POST /refresh`: Issue new access token using valid refresh token
- `POST /logout`: Invalidate refresh token in Redis
- `GET /me`: Return current user profile & active role permissions

### Patient Management (`/api/v1/patients`)
- `POST /`: Create patient profile (distinguish patient-reported vs verified)
- `GET /me`: Get current patient's profile & timeline
- `GET /{id}`: Get patient details (Doctor/Staff with consent/authorization)
- `PATCH /{id}`: Update patient details
- `POST /{id}/verify`: Doctor verifies patient-reported medical history

### Doctor & Clinic Management (`/api/v1/clinics`, `/api/v1/doctors`)
- `GET /clinics`: List clinics & departments
- `POST /clinics`: Admin creates clinic
- `GET /doctors`: List doctors by department/specialization
- `POST /doctors/{id}/availability`: Doctor/Staff configures working slots

### Appointments (`/api/v1/appointments`)
- `GET /available-slots`: Query available slots for a doctor on a specific date
- `POST /book`: Patient/Staff books appointment (prevents double booking)
- `GET /my`: List caller's appointments (Patient / Doctor)
- `POST /{id}/reschedule`: Reschedule appointment
- `POST /{id}/cancel`: Cancel appointment with reason
- `POST /{id}/check-in`: Patient check-in -> triggers queue entry creation

### Live Queue Engine (`/api/v1/queues`)
- `GET /live`: Get current queue state for doctor/clinic/department
- `POST /tokens`: Generate walk-in or appointment queue token
- `POST /{entry_id}/call`: Staff/Doctor calls next waiting patient (Atomic concurrency check)
- `POST /{entry_id}/start-consultation`: Transition queue state to `IN_CONSULTATION`
- `POST /{entry_id}/complete`: Mark queue token `COMPLETED`
- `POST /{entry_id}/skip`: Mark patient `SKIPPED`
- `POST /{entry_id}/reinsert`: Reinsert skipped or late patient back into queue

### Clinical Encounters & Prescriptions (`/api/v1/encounters`, `/api/v1/prescriptions`)
- `POST /encounters`: Doctor creates encounter record (symptoms, vitals, assessment, plan)
- `GET /encounters/patient/{patient_id}`: View patient encounter history (Requires authorization/consent)
- `POST /prescriptions`: Create structured prescription linked to encounter
- `GET /prescriptions/{id}`: Fetch structured prescription details

### Medical Documents & Private Storage (`/api/v1/documents`)
- `POST /upload-url`: Request pre-signed S3 upload URL with MIME/size validation
- `POST /confirm`: Confirm file upload, register metadata & checksum
- `GET /{id}/download-url`: Generate temporary pre-signed download link (Consent enforced)

### Patient Consent (`/api/v1/consent`)
- `POST /request`: Doctor/Clinic requests access to patient records
- `POST /{id}/grant`: Patient grants consent with scope & expiration
- `POST /{id}/revoke`: Patient revokes consent immediately

### Audit & Admin (`/api/v1/admin`, `/api/v1/audit`)
- `GET /audit-logs`: Admin views append-only audit trail
- `GET /health`, `GET /ready`: Infrastructure health checks

---

## 3. Realtime WebSockets (`/api/v1/ws/queue/{clinic_id}/{doctor_id}`)

Realtime connection delivering live updates when queue state changes.

### Event Schema:
```json
{
  "event": "TOKEN_CALLED",
  "clinic_id": "550e8400-e29b-41d4-a716-446655440000",
  "doctor_id": "7c9e6679-7425-40de-944b-e07fc1f90ae7",
  "data": {
    "token_number": 14,
    "status": "CALLED",
    "estimated_wait_minutes": 0,
    "timestamp": "2026-08-13T12:00:00Z"
  }
}
```
*Note: No sensitive PII or medical data is broadcast over public queue channels.*
