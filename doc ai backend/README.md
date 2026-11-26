# Digital Clinic Operations & Patient Care Platform — Backend

A production-grade, secure, modular monolith backend for modern clinic operations, real-time live queue management, clinical consultations, structured prescriptions, patient consent, and auditability.

---

## Technical Stack & Infrastructure

- **Language & Runtime**: Python 3.14 (Local) / Python 3.12-slim (Docker)
- **Database & ORM**: PostgreSQL 16+, SQLAlchemy 2.0 AsyncIO (`asyncpg`), Alembic
- **Schemas & Validation**: Pydantic v2
- **Cache & Realtime**: Redis 7 (Session Store, Token Revocation, Pub/Sub), WebSockets
- **Background Workers**: Celery
- **File Storage**: Private AWS S3 / MinIO
- **Testing**: pytest, pytest-asyncio, httpx (Tested against real PostgreSQL)

---

## Infrastructure & Docker Compose

Docker Compose provisions local development and integration testing services:
```bash
# Start PostgreSQL 16 and Redis 7
docker-compose up -d postgres redis
```

---

## Key Features & Business Workflows

1. **Authentication & Refresh Token Rotation**: Access tokens (15m), refresh tokens (7d) with reuse detection, Redis session revocation.
2. **Appointment Scheduling**: Availability rules, state machine transitions, double-booking prevention via PostgreSQL unique slot constraints.
3. **Concurrency-Safe Queue Engine**: Atomic token generation, `FOR UPDATE SKIP LOCKED` patient calling, skip, late patient reinsertion, wait time estimations.
4. **Clinical Encounters & Prescriptions**: Immutable consultation records, vitals, chief complaints, and structured medication prescriptions.
5. **Data Integrity & Verification**: Strict separation between `PATIENT_REPORTED` history vs `CLINICIAN_VERIFIED` medical records.
6. **Private File Storage**: S3 pre-signed URLs, MIME validation, SHA-256 integrity checksums.
7. **Patient Consent Engine**: Scope-bound, time-limited, revocable data access authorization.
8. **Append-Only Audit Log**: Security auditing for all clinical data views, consent updates, and administrative actions.
9. **Extension Boundaries**: Interfaces for AI tool execution, FHIR R4 mappings, and ABDM interoperability.

---

## Quick Start & Verification

```bash
# 1. Configure environment
cp .env.example .env

# 2. Start PostgreSQL & Redis services
docker-compose up -d postgres redis

# 3. Install dependencies
pip install -r requirements.txt

# 4. Run database migrations
alembic upgrade head

# 5. Run tests against PostgreSQL
pytest -v tests/

# 6. Start API server
uvicorn app.main:app --reload
```
