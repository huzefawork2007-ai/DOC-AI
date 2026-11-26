# MOCK DATA AUDIT — FRONTEND SOURCE CODE INVENTORY

This document provides a comprehensive inventory of all static, mock, dummy, and `localStorage`-backed data structures currently present in `Doc frontend/src/services/dataService.ts` and UI page components, along with their classification and migration target.

---

## 1. Inventory & Classification Matrix

| Data Structure / Location | Current Content / Type | Classification | Required Integration Action |
|---|---|---|---|
| `DEMO_USERS` (`dataService.ts:20-52`) | Static user records with demo emails (`patient@carepoint.demo`, etc.) | **MUST BE REPLACED / SEEDED** | Replace with real backend authentication calling `POST /api/v1/auth/login`. Pre-seed corresponding real test accounts in PostgreSQL via `scripts/seed_demo_data.py`. |
| `INITIAL_DOCTORS` (`dataService.ts:55-156`) | 5 hardcoded doctor profiles with names, ratings, consultation fees | **MUST BE REPLACED** | Fetch live doctor data from `GET /api/v1/doctors/` linked to actual PostgreSQL records. |
| `INITIAL_PATIENTS` (`dataService.ts:158-236`) | 4 hardcoded patient records with MRNs, allergies, symptoms | **MUST BE REPLACED** | Fetch patient profiles from `GET /api/v1/patients/me` (patient) or `GET /api/v1/patients/{id}` (doctor/staff). |
| `INITIAL_APPOINTMENTS` (`dataService.ts:238-293`) | 6 hardcoded appointment records with static dates and tokens | **MUST BE REPLACED** | Fetch real appointments from `GET /api/v1/appointments/my` and create via `POST /api/v1/appointments/book`. |
| `INITIAL_QUEUE` (`dataService.ts:295-365`) | 8 hardcoded queue entries with tokens `#14` to `#21` | **MUST BE REPLACED** | Replace with `GET /api/v1/queues/live/{clinic_id}/{doctor_id}` and real-time WebSocket events from `ws://localhost:8001/api/v1/ws/queue/{c}/{d}`. |
| `INITIAL_RECORDS` (`dataService.ts:367-409`) | 3 static consultation encounters and prescriptions | **MUST BE REPLACED** | Fetch real clinical encounters via `GET /api/v1/encounters/patient/{patient_id}` and create via `POST /api/v1/encounters/` + `POST /api/v1/prescriptions/`. |
| `INITIAL_DOCUMENTS` (`dataService.ts:411-442`) | 4 hardcoded document items | **MUST BE REPLACED** | Request pre-signed S3 upload URLs via `POST /api/v1/documents/upload-url` and pre-signed download URLs via `GET /api/v1/documents/{id}/download-url`. |
| `INITIAL_NOTIFICATIONS` (`dataService.ts:444-481`) | 6 mock system and queue notifications | **SAFE UI PLACEHOLDER** | Can be driven by real-time queue WebSocket events and local application alerts. |
| `INITIAL_STAFF` (`dataService.ts:483-487`) | 3 hardcoded nurse/receptionist records | **MUST BE REPLACED** | Map to backend `staff_members` table or authenticated staff session profiles. |
| `INITIAL_DEPARTMENTS` (`dataService.ts:489-494`) | 4 hardcoded clinic departments | **MUST BE REPLACED** | Fetch active departments dynamically from `GET /api/v1/clinics/`. |
| `INITIAL_AUDIT_LOGS` (`dataService.ts:496-499`) | 4 mock audit events | **MUST BE REPLACED** | Fetch real append-only audit trail from `GET /api/v1/admin/audit-logs`. |
| `localStorage` state container (`dataService.ts:502-550`) | In-memory + `localStorage` cache under key `carepoint_app_state_v2` | **MUST BE REPLACED** | Discard mock state store. Replace with asynchronous `apiClient` HTTP requests and React state/query hooks. |
| Doctor Consultation Form defaults (`DoctorConsultationPage.tsx:26-47`) | Sample symptoms, vitals (`120/80`), and default medications | **SAFE UI PLACEHOLDER** | Default pre-fill values to assist testing/demoing; inputs submit real data to backend `POST /api/v1/encounters/` and `POST /api/v1/prescriptions/`. |
| Registration form defaults (`RegisterPage.tsx:7-14`) | Pre-filled demo form fields (`John Doe`, `1990-05-15`) | **SAFE UI PLACEHOLDER** | Convenience pre-fills for rapid UI validation; submits to `POST /api/v1/auth/register`. |
