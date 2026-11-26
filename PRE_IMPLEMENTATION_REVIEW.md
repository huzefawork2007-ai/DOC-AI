# PRE-IMPLEMENTATION ARCHITECTURAL & SECURITY REVIEW

## 1. Executive Summary

This document presents the second-pass adversarial security and architectural review of the **FastAPI Backend** and **React Frontend**. It identifies security vulnerabilities in the backend API layer, evaluates token storage architectures, specifies exact contract mismatches, and establishes a strict, non-destructive integration roadmap.

---

## 2. Security Vulnerability & IDOR Audit (Source Code Deep Dive)

Inspection of backend routers and services revealed specific Insecure Direct Object Reference (IDOR) and authorization gaps in the existing backend codebase:

### 2.1 IDOR on Queue Token Generation (`POST /api/v1/queues/tokens`)
- **Vulnerability Location**: `app/api/v1/queues.py:24-33` & `app/services/queue_service.py:18-55`
- **Mechanism**: The endpoint accepts `data.patient_id` directly from the request body for callers with `role == "PATIENT"`. Unlike `app/api/v1/appointments.py:32-35` (which overrides `patient_id` from the JWT `user_id`), `queues.py` does not verify whether `data.patient_id` belongs to the calling user.
- **Impact**: A malicious patient could generate queue tokens on behalf of any other patient UUID.
- **Classification**: **SECURITY DEFECT / BLOCKER**

### 2.2 Unrestricted Access on Patient Encounter Timeline (`GET /api/v1/encounters/patient/{patient_id}`)
- **Vulnerability Location**: `app/api/v1/encounters.py:31-38`
- **Mechanism**: The endpoint permits roles `["DOCTOR", "STAFF", "ADMIN", "PATIENT"]`. However, when a `PATIENT` calls this endpoint, the backend does not check if `{patient_id}` equals the caller's own patient ID.
- **Impact**: A patient can view another patient's entire clinical encounter timeline, chief complaints, and vitals by guessing or enumerating UUIDs.
- **Classification**: **SECURITY DEFECT / BLOCKER**

### 2.3 IDOR on Medical Document Download (`GET /api/v1/documents/{id}/download-url`)
- **Vulnerability Location**: `app/services/document_service.py:84-113`
- **Mechanism**: `generate_download_url` generates an S3 pre-signed GET URL for any valid `document_id` without verifying that `requesting_user_id` is the document owner (`uploaded_by_user_id` / `patient_id`), or a clinician with active patient consent.
- **Impact**: Any authenticated user can obtain temporary access to private medical scans/PDFs of any patient.
- **Classification**: **SECURITY DEFECT / BLOCKER**

### 2.4 Missing Ownership Validation in Consent Grant/Revocation (`POST /api/v1/consent/{id}/grant` & `revoke`)
- **Vulnerability Location**: `app/services/consent_service.py:36-74`
- **Mechanism**: `grant_consent` and `revoke_consent` look up `ConsentRecord` by `id` and mutate its status without checking if `record.patient_id` corresponds to the calling `patient_user_id`.
- **Impact**: A patient can grant or revoke consent records belonging to other patients.
- **Classification**: **SECURITY DEFECT / BLOCKER**

---

## 3. Authentication Architecture & Token Strategy

### 3.1 Existing Backend Auth Contract
- **Access Token**: HS256 JWT, TTL = 15 minutes (`ACCESS_TOKEN_EXPIRE_MINUTES`). Contains `sub` (User UUID), `role`, `session_id`.
- **Refresh Token**: HS256 JWT, TTL = 7 days (`REFRESH_TOKEN_EXPIRE_DAYS`). Contains `sub`, `session_id`, `family_id`.
- **Session Table (`user_sessions`)**: Stores hashed refresh token, `family_id`, and `revoked_at`.
- **Single-Use Rotation**: Calling `POST /api/v1/auth/refresh` immediately sets `revoked_at = now()` on the used session and issues a new session in the same `family_id`.
- **Theft Detection**: If an already-revoked refresh token is re-submitted, the entire `family_id` is immediately invalidated (`TOKEN_THEFT_DETECTED`).

### 3.2 Frontend Token Storage Options & Trade-Offs

| Strategy | Security Profile | Usability / Persistence | Recommendation |
|---|---|---|---|
| **A. In-Memory Only** | High (Immune to storage XSS scraping) | Poor (Page refresh clears session, logging user out) | Sub-optimal UX without cookie support |
| **B. In-Memory Access Token + `sessionStorage` (Tab-Scoped)** | **High** (Isolated to active browser tab; cleared on tab close; immune to cross-tab leakage) | **Excellent** (Survives single-tab page reload) | **RECOMMENDED** |
| **C. `localStorage` (Permanent)** | Poor (Permanent XSS exposure; shared across all tabs and subdomains) | High | **REJECTED** |
| **D. `HttpOnly` Cookies** | Highest against XSS | Requires breaking/altering backend API JSON contract | Defer to future major release |

### 3.3 Refresh Race Condition Prevention
To prevent multiple parallel API calls from triggering simultaneous `/refresh` requests (which causes false-positive `TOKEN_THEFT_DETECTED` session family invalidation), `apiClient.ts` will maintain an active refresh promise lock:
```typescript
let refreshPromise: Promise<string> | null = null;

async function getValidToken(): Promise<string> {
  if (isTokenExpired(accessToken)) {
    if (!refreshPromise) {
      refreshPromise = executeTokenRefresh().finally(() => { refreshPromise = null; });
    }
    return refreshPromise;
  }
  return accessToken;
}
```

---

## 4. Development Seed Mechanism (Strictly Opt-In & Development-Only)

- **Requirement**: No production accounts, no automatic execution on backend startup, no hardcoded secrets in production containers.
- **Proposal**: An isolated CLI utility `scripts/seed_dev_data.py`:
  - Enforces `if settings.APP_ENV != "development": raise RuntimeError("Forbidden in non-dev environment")`.
  - Idempotent: Uses `SELECT ... WHERE email = ...` prior to inserting.
  - Provisions 4 well-defined local development testing personas:
    - Patient: `patient.john@gmail.com`
    - Doctor: `dr.house@clinic.com`
    - Staff: `staff.sarah@clinic.com`
    - Admin: `admin@clinic.com`
  - Explicitly invoked only via manual developer command: `python scripts/seed_dev_data.py`.

---

## 5. Summary of Blockers, Mismatches, and Risks

### 5.1 BLOCKERS (Must be addressed for secure integration)
1. **Backend IDOR on Queue Token Generation**: Add patient ownership check in `POST /api/v1/queues/tokens` for `PATIENT` role.
2. **Backend IDOR on Encounter History**: Restrict `GET /api/v1/encounters/patient/{patient_id}` so patients can only view their own encounter records.
3. **Backend IDOR on Document Download**: Validate caller identity in `GET /api/v1/documents/{id}/download-url`.
4. **Backend IDOR on Consent Grant/Revoke**: Enforce patient ownership in `grant_consent` and `revoke_consent`.
5. **Frontend Synchronous `localStorage` Dependency**: Refactor `dataService.ts` to asynchronous `apiClient` HTTP requests.

### 5.2 CONTRACT MISMATCHES
1. **Casing**: Backend `snake_case` vs Frontend `camelCase`.
2. **Datetime Formatting**: Backend expects strict ISO-8601 UTC strings (`scheduled_start`, `scheduled_end`), while Frontend previously stored loose strings (`"Today"`, `"10:30 AM"`).
3. **Queue Check-In Schema**: Frontend previously passed `aptId`; backend requires full `TokenGenerateRequest` (`clinic_id`, `department_id`, `doctor_id`, `patient_id`, `appointment_id`, `priority`).
4. **Encounter & Prescription Creation**: Frontend previously stored single combined JSON object; backend separates immutable `Encounter` and structured `Prescription` linked by `encounter_id`.

### 5.3 SAFE CHANGES (Zero Architectural Risk)
- Adding `apiClient.ts` and `websocketService.ts` in `Doc frontend/src/services/`.
- Aligning `Doc frontend/src/types.ts` with backend schemas.
- Preserving all React 19 pages, Tailwind v4 design tokens, and routing.
- Maintaining all 29 existing pytest suites.

---

## 6. Phased Implementation Roadmap

```
Phase 1: Backend Security Hardening & Regression Verification
├── 1.1 Patch IDOR checks in queues.py, encounters.py, document_service.py, consent_service.py.
├── 1.2 Add pytest security test cases covering IDOR boundary rejections.
└── 1.3 Run full backend test suite: PYTHONPATH=. ./.venv/bin/pytest tests/ (30+ tests passing).

Phase 2: Development Seeder (Opt-In)
└── 2.1 Implement scripts/seed_dev_data.py with strict APP_ENV=="development" guard.

Phase 3: Frontend Infrastructure (API Client & WebSocket)
├── 3.1 Implement src/services/apiClient.ts (In-memory token, sessionStorage refresh token, refresh mutex).
├── 3.2 Implement src/services/websocketService.ts (Live queue WebSocket listener).
└── 3.3 Harmonize src/types.ts models.

Phase 4: Frontend Service Modernization
└── 4.1 Update src/services/dataService.ts to route all calls asynchronously through apiClient.

Phase 5: Page-Level Workflow Integration
├── 5.1 Auth pages (LoginPage, RegisterPage).
├── 5.2 Patient portal (AppointmentsPage, LiveQueuePage, DocumentsPage, MedicalRecordsPage).
├── 5.3 Doctor portal (DoctorDashboard, DoctorQueuePage, DoctorConsultationPage).
├── 5.4 Staff portal (StaffQueueConsole, StaffWalkInsPage).
└── 5.5 Admin portal (AdminAuditLogsPage, AdminDoctorsPage, AdminDepartmentsPage).

Phase 6: Full-Stack Verification & Live Workflow Validation
├── 6.1 Frontend static analysis & build: npm run lint && npm run build.
├── 6.2 Backend test suite verification: pytest tests/.
└── 6.3 End-to-end multi-role live workflow walkthrough.
```

---

## 7. FINAL RECOMMENDATION

### **B. BLOCKED BY SECURITY/ARCHITECTURE ISSUE**

**Detailed Explanation of Blockers**:
Before wiring the frontend to the backend in production mode, the 4 backend IDOR vulnerabilities identified above in `queues.py`, `encounters.py`, `document_service.py`, and `consent_service.py` must be addressed. Because the backend is authoritative, allowing an unpatched backend to accept arbitrary `patient_id` values would compromise patient privacy if connected to a live web client.

Once these security patches and tests are approved, we can proceed with Phase 1 through Phase 6 in strict order.
