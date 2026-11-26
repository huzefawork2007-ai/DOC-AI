# Digital Clinic Operations & Patient Care Backend — API Integration Specification (`API_INTEGRATION.md`)

This document serves as the complete, authoritative API contract guide for frontend integration.

---

## 1. Global Frontend Data & Error Contract

All API responses follow uniform, predictable data contracts.

### Success Response Contract
HTTP `200 OK` or `201 Created` return the requested resource object or array.

### Error Response Contract
All error responses (HTTP `400`, `401`, `403`, `404`, `409`, `422`, `500`) return a unified error envelope:

```json
{
  "error": {
    "code": "ERROR_CODE",
    "message": "Human-readable explanation.",
    "request_id": "req_8f3a92b1c4e7",
    "details": {}
  }
}
```

#### Standard Error Codes:
- `AUTHENTICATION_FAILED` (401): Missing, invalid, or expired Bearer token.
- `PERMISSION_DENIED` (403): Caller role lacks required privilege or consent is missing.
- `RESOURCE_NOT_FOUND` (404): Target entity does not exist.
- `RESOURCE_CONFLICT` (409): Double-booking attempt or unique constraint conflict.
- `VALIDATION_FAILED` (422): Input field validation failure. Contains `details.field_errors`.
- `CONSENT_REQUIRED` (403): Patient consent is required before accessing clinical data.

### Pagination Contract
List endpoints accept `page` (default `1`, minimum `1`) and `size` (default `20`, maximum `100`).

```json
{
  "items": [],
  "total": 150,
  "page": 1,
  "size": 20,
  "pages": 8
}
```

---

## 2. Environment & Developer Setup (Task 9)

### Docker Commands:
```bash
# Start backend, PostgreSQL, and Redis in background
docker compose up -d

# Check service status & logs
docker compose ps
docker compose logs -f backend

# Stop services
docker compose down
```

### URLs:
- **Base API URL**: `http://localhost:8001/api/v1`
- **Swagger / OpenAPI UI**: `http://localhost:8001/docs`
- **ReDoc UI**: `http://localhost:8001/redoc`
- **OpenAPI JSON Spec**: `http://localhost:8001/api/v1/openapi.json`
- **Health Endpoint**: `http://localhost:8001/health`
- **Ready Endpoint**: `http://localhost:8001/ready`
- **WebSocket Endpoint**: `ws://localhost:8001/api/v1/ws/queue/{clinic_id}/{doctor_id}`

---

## 3. Endpoints by Domain

### AUTH

#### 1. `POST /api/v1/auth/register`
- **Auth**: Public
- **Role**: None
- **Request Body**:
```json
{
  "email": "user@example.com",
  "password": "SecurePassword123!",
  "full_name": "John Doe",
  "role": "PATIENT"
}
```
- **Response (`201 Created`)**:
```json
{
  "id": "c8a39f12-2d1b-4f9e-a10c-8367fb09e120",
  "email": "user@example.com",
  "full_name": "John Doe",
  "role": "PATIENT",
  "is_active": true,
  "created_at": "2026-08-13T10:00:00Z"
}
```

#### 2. `POST /api/v1/auth/login`
- **Auth**: Public
- **Request Body**:
```json
{
  "email": "user@example.com",
  "password": "SecurePassword123!"
}
```
- **Response (`200 OK`)**:
```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6...",
  "refresh_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6...",
  "token_type": "bearer",
  "expires_in": 900
}
```

#### 3. `POST /api/v1/auth/refresh`
- **Auth**: Public (requires valid refresh token in body)
- **Note**: Triggers token rotation. Reusing a revoked refresh token triggers theft detection and revokes the entire session family.

#### 4. `POST /api/v1/auth/logout`
- **Auth**: Bearer Token required
- **Response (`200 OK`)**: `{"message": "Logged out successfully."}`

#### 5. `GET /api/v1/auth/me`
- **Auth**: Bearer Token required
- **Response (`200 OK`)**: Returns `UserResponse` DTO for caller.

---

### PATIENT

#### 1. `GET /api/v1/patients/me`
- **Auth**: Bearer Token (`PATIENT` role)
- **Response (`200 OK`)**:
```json
{
  "id": "e3046894-ba94-4259-9364-58eb93b48465",
  "user_id": "c8a39f12-2d1b-4f9e-a10c-8367fb09e120",
  "full_name": "John Doe",
  "phone": "555-0199",
  "gender": "MALE",
  "dob": "1990-05-15",
  "blood_group": "O_POSITIVE",
  "address": "123 Main St",
  "emergency_contact": "555-0100"
}
```

#### 2. `PATCH /api/v1/patients/me`
- **Auth**: Bearer Token (`PATIENT` role)
- **Note**: Allows patient demographic updates. Ordinary patient updates CANNOT overwrite clinician-authored records (`Encounters`, `Prescriptions`).

#### 3. `POST /api/v1/patients/me/history`
- **Auth**: Bearer Token (`PATIENT` role)
- **Request Body**: Self-reported medical history (`condition_name`, `onset_date`, `notes`). Sets `is_verified=False`.

#### 4. `GET /api/v1/patients/{patient_id}`
- **Auth**: Bearer Token (`DOCTOR`, `STAFF`, `ADMIN`)

---

### DOCTOR

#### 1. `POST /api/v1/doctors/`
- **Auth**: Bearer Token (`ADMIN` role)
- **Request Body**: `DoctorCreate` (`user_id`, `clinic_id`, `department_id`, `full_name`, `license_number`, `specialization`, `consultation_fee`).

#### 2. `GET /api/v1/doctors/`
- **Auth**: Public / Authenticated
- **Query Params**: `clinic_id` (optional), `department_id` (optional).

#### 3. `POST /api/v1/doctors/availability`
- **Auth**: Bearer Token (`DOCTOR`, `STAFF`, `ADMIN`)

---

### CLINIC

#### 1. `POST /api/v1/clinics/`
- **Auth**: Bearer Token (`ADMIN`)
- **Request Body**: `ClinicCreate` (`name`, `address`, `phone`).

#### 2. `POST /api/v1/clinics/departments`
- **Auth**: Bearer Token (`ADMIN`)

---

### APPOINTMENTS

#### 1. `POST /api/v1/appointments/book`
- **Auth**: Bearer Token (`PATIENT`, `STAFF`, `DOCTOR`)
- **Request Body**:
```json
{
  "doctor_id": "8b1f6933-c450-490b-8611-98c906bb4109",
  "clinic_id": "270af6e4-fae4-4eb4-92e5-0836f84796bc",
  "department_id": "891054d3-9781-467a-820a-a96cdaa6fe7e",
  "scheduled_start": "2026-08-14T10:00:00Z",
  "scheduled_end": "2026-08-14T10:15:00Z",
  "reason": "Routine Checkup"
}
```
- **Error (`409 Conflict`)**: Returned if doctor slot is already booked (`SLOT_DOUBLE_BOOKED`).

#### 2. `GET /api/v1/appointments/my`
- **Auth**: Bearer Token
- **Query Params**: `page` (default `1`), `size` (default `20`).

#### 3. `POST /api/v1/appointments/{id}/cancel`
- **Auth**: Bearer Token (`PATIENT`, `STAFF`, `DOCTOR`)

---

### QUEUE ENGINE & WEBSOCKET CONTRACT (Task 4)

#### 1. `POST /api/v1/queues/tokens`
- **Auth**: Bearer Token (`PATIENT`, `STAFF`, `DOCTOR`, `ADMIN`)
- **Request Body**: `TokenGenerateRequest` (`clinic_id`, `department_id`, `doctor_id`, `patient_id`, `priority`).
- **Behavior**: Generates next sequential token for doctor today using row lock serialization.

#### 2. `POST /api/v1/queues/call-next`
- **Auth**: Bearer Token (`DOCTOR`, `STAFF`)
- **Behavior**: Uses PostgreSQL `FOR UPDATE SKIP LOCKED` to claim exactly 1 waiting token atomically.

#### 3. `POST /api/v1/queues/{id}/start-consultation`
- **Auth**: Bearer Token (`DOCTOR`)
- **State Transition**: `CALLED` -> `IN_CONSULTATION`.

#### 4. `POST /api/v1/queues/{id}/complete`
- **Auth**: Bearer Token (`DOCTOR`)
- **State Transition**: `IN_CONSULTATION` -> `COMPLETED`.

#### 5. `POST /api/v1/queues/{id}/skip`
- **Auth**: Bearer Token (`STAFF`, `DOCTOR`) -> Sets `status=SKIPPED`.

#### 6. `POST /api/v1/queues/{id}/reinsert`
- **Auth**: Bearer Token (`STAFF`, `DOCTOR`) -> Sets `status=REINSERTED`.

#### 7. `GET /api/v1/queues/today/{doctor_id}`
- **Auth**: Bearer Token (`DOCTOR`, `STAFF`, `ADMIN`)
- **Response (`200 OK`)**: `LiveQueueSummary` (`total_tokens_today`, `waiting_count`, `currently_called_token`, `in_consultation_token`, `completed_count`).

#### WebSocket Protocol Specification:
- **URL**: `ws://localhost:8001/api/v1/ws/queue/{clinic_id}/{doctor_id}`
- **Event Schema**:
```json
{
  "event": "TOKEN_CALLED",
  "data": {
    "token_number": 5,
    "status": "CALLED",
    "timestamp": "2026-08-13T10:15:00Z"
  }
}
```
- **Events Broadcasted**: `TOKEN_GENERATED`, `TOKEN_CALLED`, `CONSULTATION_STARTED`, `CONSULTATION_COMPLETED`, `PATIENT_SKIPPED`, `PATIENT_REINSERTED`.

---

### ENCOUNTERS & PRESCRIPTIONS

#### 1. `POST /api/v1/encounters/`
- **Auth**: Bearer Token (`DOCTOR`)
- **Request Body**: `EncounterCreate` (`patient_id`, `doctor_id`, `appointment_id`, `chief_complaint`, `vitals`, `observations`, `assessment`, `treatment_plan`).

#### 2. `POST /api/v1/prescriptions/`
- **Auth**: Bearer Token (`DOCTOR`)
- **Request Body**: `PrescriptionCreate` (`encounter_id`, `patient_id`, `doctor_id`, `general_instructions`, `items`).

---

### MEDICAL DOCUMENTS & FILE UPLOAD CONTRACT (Task 8)

#### Upload Protocol Flow:
1. **Frontend Request**: `POST /api/v1/documents/upload-url` (`patient_id`, `file_name`, `file_size_bytes`, `mime_type`, `document_type`, `sha256_checksum`).
2. **Backend Response**: Returns `upload_url` (S3 Pre-Signed PUT URL, 15 min TTL) and `storage_key`.
3. **Direct Upload**: Frontend uploads binary file directly to S3 via `PUT upload_url`.
4. **Download Request**: Authorized user calls `GET /api/v1/documents/{id}/download-url` -> returns short-lived GET pre-signed URL (15 min TTL). Permanent public storage URLs are NEVER exposed.

---

### CONSENT & AUDIT

#### 1. `POST /api/v1/consent/request`
- **Auth**: Bearer Token (`DOCTOR`)

#### 2. `POST /api/v1/consent/{id}/grant`
- **Auth**: Bearer Token (`PATIENT`)

#### 3. `POST /api/v1/consent/{id}/revoke`
- **Auth**: Bearer Token (`PATIENT`)

#### 4. `GET /api/v1/admin/audit-logs`
- **Auth**: Bearer Token (`ADMIN`)
- **Query Params**: `limit` (default `50`), `offset` (default `0`).
