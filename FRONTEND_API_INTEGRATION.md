# FRONTEND API & WEBSOCKET INFRASTRUCTURE INTEGRATION (PHASE 2)

## 1. Executive Overview

Phase 2 establishes a clean, decoupled, type-safe API infrastructure and service layer in the **React 19 / TypeScript** frontend (`Doc frontend/src/services/`) designed to communicate authoritatively with the **FastAPI Backend** (`http://localhost:8001/api/v1`).

Business pages and UI components remain completely untouched in this phase.

---

## 2. Architecture & Design

```
React UI Layer (Dashboards, Queue, Appointments, Records) [Preserved]
                           ↓
                Service Module Layer
   ├── authService.ts        ├── appointmentService.ts
   ├── patientService.ts     ├── queueService.ts & websocketService.ts
   ├── doctorService.ts      ├── encounterService.ts & prescriptionService.ts
   ├── clinicService.ts      └── documentService.ts & uploadUtility.ts
                           ↓
      apiClient.ts (Single-Flight Refresh Mutex & Normalized Error Engine)
                           ↓
     FastAPI Backend (http://localhost:8001/api/v1 / ws://localhost:8001)
```

---

## 3. Central API Client (`apiClient.ts`)

- **Environment-Driven Base URL**: Configured via `import.meta.env.VITE_API_BASE_URL` (defaulting to `http://localhost:8001/api/v1`). Zero hard-coded hostnames.
- **HTTP Methods Supported**: `GET`, `POST`, `PATCH`, `PUT`, `DELETE`.
- **Automatic Header Injection**: Automatically attaches `Authorization: Bearer <accessToken>` and `Content-Type: application/json` (excluding `FormData` payloads).
- **Error Normalization**: Intercepts error responses and extracts standardized fields into an `ApiError` instance:
  ```typescript
  export class ApiError extends Error {
    public readonly code: string;
    public readonly statusCode: number;
    public readonly requestId?: string;
    public readonly details?: Record<string, any>;
  }
  ```

---

## 4. Authentication & Single-Flight Refresh Mutex

### 4.1 Token Storage Strategy
- **Access Token**: Maintained strictly in-memory within the private state of the `apiClient` instance. Never stored in `localStorage`.
- **Refresh Token**: Stored in `sessionStorage` (`docai_session_refresh_token`), isolating it to the active browser tab scope.
- **Security Compliance**: No tokens are ever printed in console logs or embedded in user-facing error messages.

### 4.2 Refresh-Token Rotation & Mutex Single-Flight
Because the FastAPI backend strictly invalidates the previous session on token refresh (`revoked_at`) and revokes all user sessions if a token is reused (`TOKEN_THEFT_DETECTED`), concurrent 401s must not dispatch parallel refresh requests.

The single-flight mutex in `apiClient.ts` operates as follows:
```typescript
private refreshPromise: Promise<string> | null = null;

private async refreshAccessToken(): Promise<string> {
  if (this.refreshPromise) {
    return this.refreshPromise; // In-flight refresh shared across all waiting requests
  }

  const refreshToken = this.getRefreshToken();
  if (!refreshToken) {
    this.clearTokens();
    throw new ApiError({ code: 'AUTHENTICATION_REQUIRED', message: 'No active session.', status_code: 401 });
  }

  this.refreshPromise = (async () => {
    try {
      const response = await fetch(`${this.baseUrl}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: refreshToken }),
      });
      // Handle success & rotate tokens...
    } finally {
      this.refreshPromise = null;
    }
  })();

  return this.refreshPromise;
}
```

---

## 5. Live Queue WebSocket Engine (`websocketService.ts`)

- **URL**: `${VITE_WS_BASE_URL}/queue/${clinic_id}/${doctor_id}`
- **Supported Events**:
  - `TOKEN_GENERATED`
  - `TOKEN_CALLED`
  - `CONSULTATION_STARTED`
  - `CONSULTATION_COMPLETED`
  - `PATIENT_SKIPPED`
  - `PATIENT_REINSERTED`
- **Resilience**: Implements exponential backoff reconnection (`min(1000 * 1.5^attempts, 10000)` ms) and clean event subscriber teardown.

---

## 6. S3/MinIO Direct Pre-signed Upload Utility (`uploadUtility.ts`)

Enforces the 3-step secure upload flow:
1. Browser computes cryptographic SHA-256 checksum using Web Crypto API (`crypto.subtle.digest('SHA-256', buffer)`).
2. Client requests pre-signed PUT URL from backend: `POST /documents/upload-url`.
3. Client executes direct `PUT` to object storage with `Content-Type: file.type`.
4. Temporary download links are requested on-demand via `GET /documents/{id}/download-url`.

---

## 7. Service Layer Modules

| Service | File | Responsibilities |
|---|---|---|
| `AuthService` | `src/services/authService.ts` | Login, Registration, Session Hydration (`/auth/me`), Logout |
| `PatientService` | `src/services/patientService.ts` | Profile demographics (`/patients/me`), self-reported history |
| `DoctorService` | `src/services/doctorService.ts` | Doctor listing by clinic/department, availability configuration |
| `ClinicService` | `src/services/clinicService.ts` | Multi-clinic listing, clinic registration, department creation |
| `AppointmentService` | `src/services/appointmentService.ts` | Double-booking slot reservation (`/appointments/book`), cancellation |
| `QueueService` | `src/services/queueService.ts` | Token generation, atomic next-patient dispatch, state transitions |
| `EncounterService` | `src/services/encounterService.ts` | Clinical SOAP consultation records, patient encounter timeline |
| `PrescriptionService` | `src/services/prescriptionService.ts` | Structured multi-item e-prescriptions |
| `DocumentService` | `src/services/documentService.ts` | Pre-signed upload coordination, authorized download link generation |
| `ConsentService` | `src/services/consentService.ts` | Access consent request, grant duration, revocation |
| `AdminService` | `src/services/adminService.ts` | Append-only audit trail inspection, system health probes |

---

## 8. Verification & Build Metrics

- **Frontend TypeScript (`tsc --noEmit`)**: **0 errors**
- **Frontend Build (`vite build`)**: **Success (dist/ generated in 990ms)**
- **Backend Tests (`pytest tests/`)**: **33/33 passed in 9.94s**
- **API Health**:
  - `GET http://localhost:8001/health` → `200 OK`
  - `GET http://localhost:8001/ready` → `200 OK`
