# INTEGRATION PLAN

## 1. Files to Keep, Modify, and Create

### 1.1 Backend (`doc ai backend/`)
- **KEEP (Preserve 100% of core architecture and 29 passing tests)**:
  - `app/core/*` (config, database, security, dependencies, exceptions)
  - `app/models/*` (all SQLAlchemy models and enums)
  - `app/api/v1/*` (all REST & WebSocket endpoints)
  - `app/services/*` (business logic, concurrency, state machines)
  - `tests/*` (all unit, postgres, and workflow tests)
- **MODIFY / ENHANCE**:
  - `app/main.py` -> Ensure CORS covers `http://localhost:3000`, `http://127.0.0.1:3000` (already configured).
  - Add `scripts/seed_demo_data.py` -> Pre-seed active demo users for all 4 roles (Patient, Doctor, Staff, Admin) and standard clinic/department/doctor records so live testing is seamless.

### 1.2 Frontend (`Doc frontend/`)
- **KEEP & ENHANCE**:
  - All existing visual design, CSS styling tokens, Lucide icons, responsive layouts in `src/components/layout/AppShell.tsx` and `src/pages/*`.
- **CREATE**:
  - `src/services/apiClient.ts` -> Centralized HTTP client managing JWT `access_token` and `refresh_token`, automatic Bearer header injection, 401 token refresh retry loop, and standardized error parsing.
  - `src/services/websocketService.ts` -> Resilient WebSocket client connecting to `ws://localhost:8001/api/v1/ws/queue/:clinicId/:doctorId` with auto-reconnection and event dispatching.
- **MODIFY**:
  - `src/types.ts` -> Align TypeScript models with backend Pydantic schemas (e.g. UUID types, snake_case mapping / bidirectional adaptors, enums).
  - `src/services/dataService.ts` -> Wire `DataService` methods to call the real backend API asynchronously while providing smooth fallback/mock synchronization for uninitialized states.
  - `src/pages/auth/LoginPage.tsx` -> Connect to `apiClient.login(email, password)` with 1-click role switcher auto-filling demo credentials.
  - `src/pages/auth/RegisterPage.tsx` -> Connect to `apiClient.register(...)`.
  - `src/pages/patient/*` -> Connect appointment booking, check-in token generation, real-time queue WebSocket listener, document upload with SHA-256 pre-signed URLs, and encounter history viewing.
  - `src/pages/doctor/*` -> Connect queue call-next, start consultation, clinical encounter creation, structured prescription creation, and queue completion.
  - `src/pages/staff/*` -> Connect reception queue console, call-next, skip, reinsert, and walk-in token generation.
  - `src/pages/admin/*` -> Connect real audit logs (`/api/v1/admin/audit-logs`), doctor creation, department creation, and availability settings.

---

## 2. API Mismatch Remediation Strategy

1. **Authentication & Token Lifecycle**:
   - Access token stored in memory & `sessionStorage` for immediate API requests.
   - Refresh token saved for silent token renewal on expiration.
   - Backend `POST /api/v1/auth/me` and `GET /api/v1/patients/me` hydrate the frontend session.
2. **Field Names & Casing**:
   - Backend uses `snake_case` (e.g. `patient_id`, `doctor_id`, `token_number`).
   - Adapters in `apiClient.ts` / `dataService.ts` normalize between frontend camelCase UI models and backend snake_case schemas.
3. **Queue & Appointment State Machines**:
   - Frontend check-in directly calls `POST /api/v1/queues/tokens` with `appointment_id`.
   - Doctor consultation completion triggers `POST /api/v1/encounters/` + `POST /api/v1/prescriptions/` + `POST /api/v1/queues/{id}/complete`.

---

## 3. Environment & Docker Configuration Strategy

- **Development Port Mapping**:
  - Frontend: `http://localhost:3000`
  - Backend: `http://localhost:8001` (container port 8000 mapped to 8001)
  - PostgreSQL 16: `localhost:5433` (container port 5432 mapped to 5433)
  - Redis 7: `localhost:6379`
  - MinIO / S3: `http://localhost:9000`
- **Environment Files**:
  - Backend: `.env` configured for `localhost:5433` PostgreSQL and `localhost:6379` Redis.
  - Frontend: `.env` with `VITE_API_BASE_URL=http://localhost:8001/api/v1` and `VITE_WS_BASE_URL=ws://localhost:8001/api/v1/ws`.

---

## 4. Verification Plan

1. **Backend Tests**: Run `PYTHONPATH=. ./.venv/bin/pytest tests/` (All 29 tests must pass).
2. **Frontend Validation**:
   - `npm run lint` (`tsc --noEmit`)
   - `npm run build`
3. **End-to-End Workflow Testing**:
   - Seed database with clean test environment.
   - Execute Patient registration -> Login -> Book appointment -> Check-in token -> Doctor calls token -> Start consultation -> Record encounter & prescription -> Complete consultation -> Admin inspects audit log.
