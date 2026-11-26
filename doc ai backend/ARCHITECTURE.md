# System Architecture — Digital Clinic Operations & Patient Care Platform

## 1. Executive Summary & Architectural Goals

The **Digital Clinic Operations & Patient Care Platform** is designed as a **Production-Grade Modular Monolith** serving modern healthcare workflows: patient scheduling, clinic check-in, live queue token management, consultation recording, structured prescription issuance, consent-gated medical record access, private document storage, and auditability.

### Primary Architectural Principles:
1. **Modular Monolith**: Domain boundaries are isolated inside a clean directory structure (`core`, `models`, `schemas`, `services`, `repositories`, `api`, `permissions`, `workers`, `storage`, `integrations`, `ai`).
2. **Clinical Data Integrity**: Clear distinction between *patient-reported* data (unverified) vs *clinician-verified* data (immutable/append-only).
3. **Concurrency-Safe Queue Engine**: PostgreSQL row-level locks (`FOR UPDATE SKIP LOCKED`) and atomic transactions for queue calling, token generation, and state transitions.
4. **Session-Backed Authentication & Revocation**: JWT access tokens validated against Redis session states; refresh token rotation with reuse detection.
5. **Contextual & Resource-Level Authorization**: RBAC combined with patient consent checks for medical record access.
6. **Append-Only Auditability**: Immutable audit trail for all sensitive clinical, administrative, and access events.
7. **Real PostgreSQL Integration Testing**: No SQLite substitution for integration or concurrency tests. Real PostgreSQL containerized via Docker is the single source of truth for database testing.
8. **Architectural Extension Boundaries**: Interfaces for AI, FHIR, and ABDM without premature fake implementations.

---

## 2. High-Level Architecture Diagram

```
+------------------------------------------------------------------------+
|                          API Clients / Frontends                       |
|           (Patient Mobile/Web App, Doctor Dashboard, Staff Queue)        |
+------------------------------------------------------------------------+
                                    |
                                  HTTPS / WSS
                                    v
+------------------------------------------------------------------------+
|                            FastAPI Layer                               |
|   +----------------------------------------------------------------+   |
|   | Auth (JWT + Session Check), CORS, Rate Limiter, Request-IDs    |   |
|   +----------------------------------------------------------------+   |
|   | REST Router v1 (/api/v1/...) | WebSockets Manager (Live Queue)  |   |
|   +----------------------------------------------------------------+   |
+------------------------------------------------------------------------+
                                    |
            +-----------------------+-----------------------+
            |                       |                       |
            v                       v                       v
+-----------------------+ +-------------------+ +------------------------+
|  Application Services | | Contextual Auth & | | Real PostgreSQL DB     |
|  - Auth & Session     | | Consent Engine    | |  - SQLAlchemy 2.0 Async|
|  - Patient Service    | |  - Patient Access | |  - Row Locking         |
|  - Appointment Engine | |  - Doctor Consent | |  - Constraints         |
|  - Queue Engine       | +-------------------+ +------------------------+
|  - Encounter Service  |                                   |
|  - Prescription Engine| +-------------------+ +------------------------+
|  - Consent Service    | | Redis Store       | | Private Object Storage |
|  - Audit Service      | |  - Session TTL    | | S3 / MinIO (Pre-signed|
+-----------------------+ |  - Revocation     | | URLs & Checksums)      |
                          |  - Pub/Sub Queue  | +------------------------+
                          +-------------------+
```

---

## 3. Module Breakdown & Domain Boundaries

### Core Infrastructure
- `app.core.config`: Pydantic settings loading environment configuration.
- `app.core.security`: Hashing (Argon2id), JWT issue & verification, permission checks.
- `app.core.database`: SQLAlchemy 2.0 Async Engine with PostgreSQL `asyncpg` driver.
- `app.core.dependencies`: FastAPI dependency injection (DB sessions, authenticated user, Redis sessions).

### Domain Modules
1. **Authentication & Identity (`auth`)**: Registration, login, refresh token rotation with reuse detection, instant session revocation, password invalidation.
2. **Users & Profiles (`users`, `patients`, `doctors`, `staff`, `clinics`)**: Roles (PATIENT, DOCTOR, STAFF, ADMIN), clinic associations, practitioner availability schedules.
3. **Appointments (`appointments`)**: Booking, cancellation, rescheduling, slot availability, explicit state transitions (`REQUESTED` -> `CONFIRMED` -> `CHECKED_IN` -> `IN_QUEUE` -> `IN_CONSULTATION` -> `COMPLETED`).
4. **Queue Engine (`queues`)**: Scoped daily token generation, check-in, call next via `FOR UPDATE SKIP LOCKED`, skip, no-show, late patient reinsertion, concurrency control.
5. **Clinical Encounters (`encounters`)**: Consultation recording, chief complaints, vitals, observations, diagnosis, treatment plan (Immutable clinical records).
6. **Structured Prescriptions (`prescriptions`)**: Structured medication items (drug, dose, frequency, duration, instructions), linked to clinical encounters.
7. **Medical Documents & Storage (`documents`)**: Private file uploads to S3/MinIO, pre-signed ephemeral download links, SHA-256 integrity checksums, MIME validation.
8. **Patient Consent (`consent`)**: Granular access control requests granted by patients to doctors/clinics with scope, duration, and instant revocation support.
9. **Notifications (`notifications`)**: Async reminder dispatching (Email/SMS/Push) via Celery background tasks.
10. **Audit System (`audit`)**: Append-only auditing for all sensitive record access and administrative actions.
11. **Real-Time Gateway (`realtime`)**: WebSocket broadcasting for live queue position and state changes backed by Redis Pub/Sub.

---

## 4. Extension Interfaces (AI, FHIR, ABDM)

- **AI Gateway (`app/ai/gateway.py`)**: Abstract interface boundary defining safe tool execution primitives. No LLM dependency during core workflow build.
- **FHIR Boundary (`app/integrations/fhir/`)**: Entity mapping interfaces for FHIR R4 resources (`Patient`, `Practitioner`, `Appointment`, `Encounter`, `MedicationRequest`).
- **ABDM Boundary (`app/integrations/abdm/`)**: Interface boundary reserved for Ayushman Bharat Digital Mission health ID and consent artifacts.

---

## 5. Deployment & Runtime Infrastructure

- **Docker Compose**: Containerized setup linking PostgreSQL 16, Redis 7, and FastAPI.
- **Production Base Image**: `python:3.12-slim` (or `3.14-slim`) ensuring tested ABI compatibility.
