# UNIVERSITY PROJECT TECHNICAL & PRACTICAL FILE REFERENCE
## Project Name: DOC-AI — Digital Clinic Operations & Patient Care Platform

> **How to use this document:**
> This reference document contains the complete technical architecture, mathematical/algorithmic details, database schemas, workflow pipelines, and verification metrics of the **DOC-AI** project.
> - **Direct Submission**: You can use the sections below directly for your college Project Report / Black Book / Practical File.
> - **AI Generation**: You can upload or copy-paste this document into ChatGPT, Claude, Gemini, or DeepSeek with the prompts provided at the end (Section 13) to automatically generate a 50+ page university dissertation/report.

---

## 1. Project Title & Abstract

### Title
**DOC-AI: An Enterprise-Grade Modular Monolith for Digital Clinic Operations, Concurrency-Safe Queue Orchestration, and Consent-Gated Clinical Encounters**

### Abstract
Modern outpatient clinics frequently suffer from chaotic patient queues, unpredictable waiting times, manual paper-based record fragmentation, and unauthorized access to sensitive health information. **DOC-AI** addresses these challenges by delivering an end-to-end digital clinic operating system. 

Built as a clean modular monolith, DOC-AI integrates:
1. A **concurrency-safe queue orchestration engine** leveraging PostgreSQL row-level locking (`FOR UPDATE SKIP LOCKED`) to eliminate token race conditions during high-volume walk-ins and appointments.
2. A **session-backed authentication framework** combining short-lived JWTs (15 min) with Redis-governed refresh token rotation (7 days) and instantaneous revocation.
3. A **multi-role clinical portal (RBAC)** serving Patients, Doctors, Receptionists/Staff, and Administrators with strict data segmentation.
4. An **immutable clinical encounter and structured e-prescription engine** that strictly separates patient-reported history from clinician-verified diagnostic notes.
5. A **consent-gated private document management system** utilizing pre-signed URLs and SHA-256 cryptographic verification over S3/MinIO.
6. An **append-only audit trail** guaranteeing tamper-evident accountability for all protected health information (PHI) interactions.

---

## 2. Problem Statement & Motivation

### Existing Clinic Limitations
1. **Queue Chaos & Double-Booking**: Traditional systems suffer from race conditions when receptionists check in walk-in patients simultaneously with online scheduled patients.
2. **Security Vulnerabilities**: Many web-based clinic tools store long-lived tokens in browser storage without server-side revocation, creating severe session hijacking vulnerabilities.
3. **Data Pollution**: Patient-reported symptoms and vital self-readings are frequently blended with doctor-verified records, resulting in medical errors.
4. **Lack of Patient Consent**: Medical records and test results are typically accessible across hospital staff without explicit, time-bounded patient authorization.
5. **No Tamper-Evident Auditability**: Access to medical records is rarely logged in an immutable, append-only manner.

### Proposed Solution (DOC-AI)
DOC-AI introduces strict architectural discipline to outpatient healthcare:
- Guaranteed single-token assignment via atomic database operations.
- Real-time queue telemetry via WebSockets to reduce perceived waiting time.
- Cryptographically verified, scope-bound consent access.
- Fast, typed full-stack architecture using **FastAPI (Python 3.12+)**, **React 19**, **TypeScript**, **PostgreSQL 16**, and **Redis 7**.

---

## 3. System Hardware & Software Requirements

### Hardware Requirements
- **Development Workstation**: Intel Core i5 / AMD Ryzen 5 or Apple Silicon (M1/M2/M3), 16 GB RAM minimum, 20 GB free SSD storage.
- **Production Server (Recommended)**: 2 vCPU, 4 GB RAM, Linux Ubuntu 22.04 LTS or cloud container runtime (AWS ECS / GCP Cloud Run).
- **Client Devices**: Modern desktop browser (Chrome 120+, Firefox 120+, Safari 17+) or mobile browser with WebSocket support.

### Software Specifications & Dependencies
- **Backend Language**: Python 3.12+ (tested on Python 3.14)
- **Web Framework**: FastAPI 0.111+ (ASGI)
- **ORM & Database Driver**: SQLAlchemy 2.0 (AsyncIO), `asyncpg`
- **Database**: PostgreSQL 16
- **Caching & Pub/Sub**: Redis 7
- **Object Storage**: MinIO / AWS S3 Compatible Storage
- **Frontend Framework**: React 19, TypeScript 5.8, Vite 6
- **Styling**: Tailwind CSS v4, Lucide React
- **Testing Tools**: `pytest`, `pytest-asyncio`, `httpx` (Integration tested against real PostgreSQL instances)

---

## 4. System Architecture & High-Level Design

### Architectural Paradigm: Modular Monolith
DOC-AI intentionally avoids microservice network overhead while maintaining strict domain separation:

```
+------------------------------------------------------------------------+
|                      React 19 + TypeScript SPA                         |
|   (Patient Portal, Doctor Consultation, Staff Console, Admin Dash)     |
+------------------------------------------------------------------------+
                                   |
                             HTTPS / WSS
                                   v
+------------------------------------------------------------------------+
|                          FastAPI API Gateway                           |
|   - Rate Limiting (SlowAPI)       - JWT + Redis Session Middleware     |
|   - CORS Security                 - Request Correlation ID Injection   |
+------------------------------------------------------------------------+
                                   |
         +-------------------------+-------------------------+
         |                         |                         |
         v                         v                         v
+-----------------+       +-----------------+       +--------------------+
|  Core Services  |       |  Domain Engines |       |  Persistent Layer  |
| - Auth & Token  |       | - Queue Engine  |       | - PostgreSQL 16    |
| - RBAC Engine   |       | - Encounters    |       |   (Row-locks, ACID)|
| - Audit Service |       | - Prescriptions |       | - Redis 7 (Cache)  |
| - Storage S3    |       | - Consent Gate  |       | - MinIO (Encrypted)|
+-----------------+       +-----------------+       +--------------------+
```

### Key Architectural Layers:
1. **API Routing Layer (`app/api/v1`)**: Handles HTTP status mapping, schema validation via Pydantic v2, and dependency injection.
2. **Business Services Layer (`app/services`)**: Enforces state machines, transactional integrity, and cross-module business rules.
3. **Repository Layer (`app/repositories`)**: Encapsulates database queries using SQLAlchemy 2.0 Async Select statements.
4. **Domain Model Layer (`app/models`)**: Declares database schemas, composite unique keys, foreign keys, and indexes.

---

## 5. Functional Modules Breakdown

### 5.1 Authentication & Session Management Module
- **Dual-Token System**:
  - Access Token: RS256/HS256 signed JWT, 15-minute expiration, containing `sub`, `role`, and `session_id`.
  - Refresh Token: Cryptographically random string stored as a SHA-256 hash in PostgreSQL, 7-day expiration.
- **Session Revocation & Anti-Replay**:
  - Each login creates a Redis session record (`session:{session_id}`).
  - Logout or security revocation marks the session invalid in Redis, instantly rejecting access tokens before their 15-minute expiration.
  - Refresh token reuse detection: If an expired or already-rotated refresh token is used, all tokens associated with that user family are revoked immediately.

### 5.2 Multi-Role Portal (RBAC) Module
- **Patient**: Search doctors, book appointment slots, view live queue token status, view verified clinical summaries, view e-prescriptions, grant/revoke doctor consent for documents.
- **Doctor**: Real-time queue view, call next patient, conduct clinical consultation, record vital signs, write structured e-prescriptions, access consent-authorized patient history.
- **Staff / Receptionist**: Check-in arrival of booked patients, issue walk-in queue tokens, manage doctor availability overrides, reinsert late patients into the queue.
- **Admin**: Staff onboarding, doctor credential verification, department management, operational analytics, and immutable security audit log inspection.

### 5.3 Concurrency-Safe Queue Engine Module
- **Problem**: When a clinic receives 50 walk-ins per minute alongside pre-booked online patients, two patients could be assigned token `#12` or called simultaneously by doctors in multi-chair clinics.
- **Algorithm**:
  1. Token generation executes inside an atomic PostgreSQL serial sequence per clinic per day.
  2. Calling the next patient utilizes:
     ```sql
     SELECT * FROM queue_tokens 
     WHERE clinic_id = :clinic_id 
       AND status = 'WAITING' 
     ORDER BY priority_weight DESC, token_number ASC 
     LIMIT 1 
     FOR UPDATE SKIP LOCKED;
     ```
  3. `SKIP LOCKED` ensures that if Doctor A and Doctor B call next simultaneously, they are locked to disjoint rows with zero lock contention or duplicate token calling.
  4. Real-time broadcast pushes queue updates over WebSockets (`/api/v1/ws/queue/{clinic_id}`).

### 5.4 Clinical Encounters & Structured E-Prescriptions Module
- **Separation of Concerns**:
  - `PATIENT_REPORTED`: Allergies, family history, and symptoms entered by the patient are stored with an unverified flag.
  - `CLINICIAN_VERIFIED`: Consultation notes, physical examination findings, diagnoses (ICD-ready), and clinical decisions recorded by the licensed physician are immutable once finalized.
- **E-Prescription Structure**:
  - Medication name, dosage form (Tablet, Syrup, Injection), strength (e.g., 500mg), frequency (e.g., 1-0-1), duration in days, and special instructions.
  - Digitally signed with timestamp, doctor ID, and license number.

### 5.5 Consent-Gated Document Storage Module
- Files (Lab reports, MRI scans, Discharge summaries) are stored in private object storage (S3/MinIO).
- Direct file upload/download through the API server is avoided to prevent memory bottlenecks.
- The server generates pre-signed PUT and GET URLs with 15-minute validity after verifying:
  1. Patient ownership OR
  2. Active, non-expired Doctor Consent granted by the patient (`status = 'ACTIVE'`, `expires_at > NOW()`).
- File integrity is verified using client-supplied and server-verified SHA-256 hashes.

### 5.6 Tamper-Evident Audit Logging Module
- Every access to protected health information (PHI) emits an immutable audit event:
  - `actor_id`: User initiating the action.
  - `action`: `PATIENT_RECORD_VIEW`, `DOCUMENT_DOWNLOAD`, `CONSENT_REVOCATION`, etc.
  - `resource_id`: Identifier of the accessed record.
  - `ip_address` & `user_agent`: Network telemetry.
  - `timestamp`: UTC ISO-8601 server timestamp.
- Audit table is append-only (`INSERT` permitted; `UPDATE` and `DELETE` rejected via database triggers).

---

## 6. Database Schema & Data Models

### Key Entities & Relations
1. `users`: Core identity table (id, email, password_hash, role [PATIENT, DOCTOR, STAFF, ADMIN], is_active, created_at).
2. `patient_profiles`: Demographics, blood group, emergency contact, linked to `user_id`.
3. `doctor_profiles`: Medical registration number, specialization, department_id, consultation_fee.
4. `clinics`: Clinic details, active operational hours, time zone.
5. `appointments`: Clinic_id, patient_id, doctor_id, scheduled_start, scheduled_end, status (BOOKED, CHECKED_IN, COMPLETED, CANCELLED).
   - Constraint: `EXCLUDE USING gist (doctor_id WITH =, tstzrange(scheduled_start, scheduled_end) WITH &&)` ensures zero double-booking.
6. `queue_tokens`: Daily clinic token sequence, token_number, patient_id, appointment_id, status (WAITING, CALLED, IN_CONSULTATION, COMPLETED, SKIPPED).
7. `encounters`: Doctor_id, patient_id, appointment_id, chief_complaint, examination_notes, diagnosis, status (IN_PROGRESS, FINALIZED).
8. `prescriptions`: Encounter_id, patient_id, doctor_id, medication_data (JSONB items: name, dosage, frequency, duration).
9. `consents`: Patient_id, granted_to_doctor_id, scope (FULL, PRESCRIPTIONS_ONLY, LAB_ONLY), valid_from, expires_at, status.
10. `audit_logs`: Actor_id, action_type, entity_name, entity_id, ip_address, timestamp.

---

## 7. Key REST & WebSocket API Endpoints

| Method | Endpoint | Description | Role Required |
|---|---|---|---|
| `POST` | `/api/v1/auth/register` | User Registration | Public |
| `POST` | `/api/v1/auth/login` | Login, returns JWT + Set-Cookie Refresh | Public |
| `POST` | `/api/v1/auth/refresh` | Rotate Refresh Token | Public |
| `POST` | `/api/v1/auth/logout` | Invalidate Session in Redis | Authenticated |
| `GET` | `/api/v1/doctors` | Search & Filter Doctors by Specialization | Public / Patient |
| `POST` | `/api/v1/appointments` | Book Appointment Slot | Patient |
| `POST` | `/api/v1/queue/check-in` | Check in booked patient / Generate token | Staff / Patient |
| `POST` | `/api/v1/queue/walk-in` | Issue Walk-in Token | Staff |
| `POST` | `/api/v1/queue/call-next` | Atomic call next patient (`SKIP LOCKED`) | Doctor |
| `WS` | `/api/v1/ws/queue/{clinic_id}` | Live Queue WebSocket Telemetry | Public / Patient |
| `POST` | `/api/v1/encounters` | Start Clinical Encounter | Doctor |
| `POST` | `/api/v1/prescriptions` | Issue Digital Structured E-Prescription | Doctor |
| `POST` | `/api/v1/consents` | Grant Doctor Access to Medical History | Patient |
| `GET` | `/api/v1/audit/logs` | Fetch Security Audit Logs | Admin |

---

## 8. Clinical Workflow: Step-by-Step Execution Journey

```mermaid
sequenceDiagram
    autonumber
    actor Patient
    actor Receptionist
    actor Doctor
    participant System as DOC-AI Platform

    Patient->>System: 1. Search Doctor & Book Appointment Slot
    System-->>Patient: Appointment Confirmed (#APT-101)
    
    Note over Patient,Receptionist: Patient arrives at Clinic
    Patient->>Receptionist: Arrives at Clinic Counter
    Receptionist->>System: Check-in Patient (#APT-101)
    System->>System: Atomic Token Generation: Token #07
    System-->>Patient: WebSocket Alert: You are #07 (Est. Wait: 15 mins)

    Note over Doctor,System: Consultation Room
    Doctor->>System: Click "Call Next Patient"
    System->>System: FOR UPDATE SKIP LOCKED (Locks Token #07)
    System-->>Doctor: Patient Details & Medical History (Consent Checked)
    System-->>Patient: Display Board & Mobile Alert: "Token #07 - Room 3"

    Doctor->>System: Record Vitals & Chief Complaints
    Doctor->>System: Add Structured Medication (Paracetamol 500mg, 1-0-1, 3 Days)
    Doctor->>System: Finalize Consultation & Sign E-Prescription
    System-->>Patient: Digital E-Prescription Available on Patient Portal
    System->>System: Emit Immutable Audit Log Entry
```

---

## 9. Test Cases & Verification Results

| Test ID | Module | Scenario | Expected Result | Status |
|---|---|---|---|---|
| `TC-AUTH-01` | Auth | Valid credentials login | Returns 200, JWT token, Sets Redis session | PASS |
| `TC-AUTH-02` | Auth | Token reuse after rotation | Revokes token family, returns 401 Unauthorized | PASS |
| `TC-QUEUE-01` | Queue | 20 Concurrent walk-in token requests | 20 Unique sequential tokens, zero duplicates | PASS |
| `TC-QUEUE-02` | Queue | Doctor call-next with 2 simultaneous doctors | No race condition, each gets unique token via `SKIP LOCKED` | PASS |
| `TC-CLIN-01` | Clinical | Doctor creates encounter & prescription | Encounters finalized, prescription stored as JSONB | PASS |
| `TC-CONS-01` | Consent | Doctor accesses records without patient consent | 403 Forbidden with security audit log entry | PASS |
| `TC-CONS-02` | Consent | Doctor accesses records with active consent | 200 OK with pre-signed download URL | PASS |
| `TC-AUDT-01` | Audit | Attempt direct SQL UPDATE on audit table | Blocked by PostgreSQL trigger constraint | PASS |

---

## 10. University Viva-Voce Questions & Model Answers

**Q1: What is the primary architecture of DOC-AI, and why was it chosen over Microservices?**
> **Answer**: DOC-AI is built as a **Production-Grade Modular Monolith**. For healthcare clinic operations, a modular monolith eliminates distributed transaction failures (like the 2-phase commit problem), network serialization latency, and complex deployment overhead, while preserving strict domain boundaries (`core`, `services`, `repositories`, `models`). It can be split into microservices in the future if scale demands it.

**Q2: How do you prevent race conditions when generating queue tokens or calling patients?**
> **Answer**: We use PostgreSQL row-level locks with the `FOR UPDATE SKIP LOCKED` clause. When a doctor requests the next patient, the query locks the top waiting record and skips rows already being processed by other concurrent transactions, guaranteeing that two doctors never call the same patient simultaneously.

**Q3: How is patient medical data protected against unauthorized doctor access?**
> **Answer**: DOC-AI implements **Contextual Consent-Gated Access Control**. A doctor cannot view a patient's historical records merely because they are a doctor in the hospital. The system queries the `consents` table to verify that an active, non-expired consent grant exists from that specific patient to that doctor before generating secure, pre-signed URLs.

**Q4: How does session revocation work with JWTs since JWTs are stateless?**
> **Answer**: DOC-AI implements a hybrid architecture: Access tokens are short-lived (15 minutes) and carry a `session_id`. Every authenticated API request validates the `session_id` against **Redis**. When a user logs out or is revoked, the Redis session key is removed or blacklisted immediately, revoking access without waiting for the JWT expiration time.

**Q5: What is the distinction between Patient-Reported and Clinician-Verified data?**
> **Answer**: Patient-reported data (such as self-recorded allergies or past illness) is unverified and flagged as `PATIENT_REPORTED`. Clinician-verified records (diagnoses, official vitals, and e-prescriptions) can only be entered by licensed practitioners during an active consultation and become immutable upon finalization to ensure medical-legal integrity.

---

## 11. Complete Directory Structure Reference

```
Doc ai/
├── README.md                                  <- GitHub repository landing page
├── PROJECT_PRACTICAL_TECHNICAL_FILE_REFERENCE.md <- University submission & AI master reference
├── doc ai backend/                            <- FastAPI Backend Engine
│   ├── app/
│   │   ├── api/v1/                            <- REST endpoints & WebSocket controllers
│   │   ├── core/                              <- Security, config, database session, Redis
│   │   ├── models/                            <- SQLAlchemy 2.0 Async PostgreSQL models
│   │   ├── schemas/                           <- Pydantic v2 validation models
│   │   ├── services/                          <- Queue engine, encounters, auth logic
│   │   ├── repositories/                      <- Data access layer
│   │   └── main.py                            <- Application entrypoint & middleware
│   ├── migrations/                            <- Alembic database migrations
│   ├── tests/                                 <- Pytest suite (tested on PostgreSQL)
│   ├── docker-compose.yml                     <- PostgreSQL 16 & Redis 7 services
│   └── requirements.txt                       <- Python dependencies
└── Doc frontend/                              <- React 19 Frontend Application
    ├── src/
    │   ├── components/                        <- UI widgets, navigation shells, auth guards
    │   ├── pages/
    │   │   ├── auth/                          <- Login, Register, Forgot Password
    │   │   ├── patient/                       <- Patient Dashboard, Queue, Appointments, Records
    │   │   ├── doctor/                        <- Doctor Console, Consultation Room, Queue
    │   │   ├── staff/                         <- Reception Desk, Walk-in Token Generator
    │   │   └── admin/                         <- Clinic Settings, Staff Roster, Audit Logs
    │   ├── services/                          <- Axios/Fetch API client & WebSocket listeners
    │   └── App.tsx                            <- Client router & role protection
    └── package.json                           <- Node dependencies
```

---

## 12. Future Enhancements
1. **ABDM (Ayushman Bharat Digital Mission) & FHIR R4 Compatibility**: Integration of the ABHA health ID for unified national health record exchange.
2. **AI Diagnostic Co-Pilot**: LLM-assisted transcription of doctor-patient voice dialogues into structured SOAP (Subjective, Objective, Assessment, Plan) consultation notes.
3. **Automated Drug-Drug Interaction Warnings**: Real-time cross-referencing of prescribed medications against patient allergy history and concurrent prescriptions.

---

## 13. Prompts to Generate Your University Report / Practical File Using AI

Copy and paste the prompt below into **ChatGPT (GPT-4o)**, **Claude 3.5 Sonnet**, or **Google Gemini** along with this file:

### Master Prompt for University Project Report Generation:
```text
Act as a Senior Computer Science Professor and Technical Report Writer. 
I am attaching/providing the complete technical specification of my final-year engineering project titled "DOC-AI: Digital Clinic Operations & Patient Care Platform".

Generate a comprehensive, formal Academic Project Report (Technical Practical File / Black Book) formatted according to University Guidelines. The report must contain the following structured chapters:

Chapter 1: INTRODUCTION
- 1.1 Project Overview & Background
- 1.2 Problem Statement
- 1.3 Objectives and Scope
- 1.4 Feasibility Study (Technical, Operational, Economic)

Chapter 2: LITERATURE REVIEW & EXISTING SYSTEMS
- 2.1 Survey of Current Outpatient Clinic Systems
- 2.2 Shortcomings of Existing Systems
- 2.3 Proposed System Highlights and Advantages

Chapter 3: SYSTEM REQUIREMENTS SPECIFICATION (SRS)
- 3.1 Hardware Requirements
- 3.2 Software Requirements
- 3.3 Functional Requirements (Module-by-Module)
- 3.4 Non-Functional Requirements (Security, Concurrency, Availability, Latency)

Chapter 4: SYSTEM DESIGN & ARCHITECTURE
- 4.1 Modular Monolith Architecture Diagram & Explanation
- 4.2 Concurrency-Safe Queue Engine Mechanism (PostgreSQL row-level locking)
- 4.3 Database Design: Entity-Relationship (ER) Schema, Table Dictionary & Constraints
- 4.4 Data Flow Diagrams (DFD Level 0, Level 1, Level 2)
- 4.5 Use Case Diagrams and Sequence Diagrams for Patient-Doctor Consultation Workflow

Chapter 5: IMPLEMENTATION DETAILS
- 5.1 Tech Stack Justification (FastAPI, React 19, PostgreSQL 16, Redis 7)
- 5.2 Key Code Snippets with Explanation (Queue atomic selection, JWT + Redis session validation, Consent verification)
- 5.3 Security Hardening & Immutable Audit Trail

Chapter 6: TESTING & VERIFICATION
- 6.1 Testing Methodology (Unit, Integration, Concurrency Testing)
- 6.2 Test Cases Table with Inputs, Expected Outputs, and Actual Results

Chapter 7: CONCLUSION & FUTURE SCOPE
- 7.1 Summary of Contributions
- 7.2 Future Enhancements (ABDM / FHIR R4 interoperability, AI diagnostic assistance)

REFERENCES & BIBLIOGRAPHY (IEEE Format)

Make the language formal, academic, mathematically rigorous, and ready for university submission.
```
