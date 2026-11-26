# Testing Strategy & Quality Assurance Specifications — Digital Clinic Operations

## 1. Core Testing Guidelines

1. **No SQLite Substitution for PostgreSQL**:
   - Integration tests, persistence API tests, DB constraint tests, and queue concurrency tests MUST run against real **PostgreSQL** (via Docker or local PostgreSQL daemon).
   - SQLite is NOT used for integration testing and is never treated as proof of PostgreSQL correctness.
2. **Prioritized Critical-Path Testing**:
   Rather than chasing an arbitrary code coverage percentage, testing prioritizes thorough coverage of security, data integrity, concurrency, and healthcare business logic:
   - **Authentication**: Registration, password hashing, JWT issue, refresh token rotation, token reuse detection, session revocation, logout.
   - **Authorization & RBAC**: Patient, Doctor, Staff, and Admin boundary enforcement.
   - **IDOR & Patient Isolation**: Verifying Patient A cannot read/modify Patient B's records or documents.
   - **Consent Enforcement**: Verifying doctor access is blocked when consent is expired/revoked.
   - **Medical Document Access**: S3 URL authorization, MIME/size validation, SHA-256 checksum verification.
   - **Appointment Double-Booking**: Verification that concurrent booking attempts for the same doctor slot fail with slot reservation conflict.
   - **Queue Concurrency**: Real PostgreSQL integration tests using `asyncio.gather` simulating simultaneous "call next patient" requests from multiple staff members.
   - **Queue State Transitions**: Rejecting invalid state jumps (e.g. `WAITING` directly to `COMPLETED`).
   - **Structured Prescriptions**: Validating encounter linkage and positive dosage/duration rules.
   - **Clinical Data Integrity**: Verifying patient updates cannot overwrite clinician-verified medical history.
   - **Audit Logging**: Ensuring sensitive record access generates immutable audit logs.
   - **End-to-End Workflows**: Full Patient, Doctor, and Staff journeys.

---

## 2. Test Suite Organization

```
tests/
├── unit/
│   ├── test_password_hashing.py
│   ├── test_appointment_state_machine.py
│   ├── test_queue_state_transitions.py
│   └── test_prescription_item_validation.py
├── integration/
│   ├── test_postgres_constraints.py
│   ├── test_postgres_cascade_behavior.py
│   ├── test_redis_session_revocation.py
│   └── test_repository_layer.py
├── api/
│   ├── test_auth_api.py
│   ├── test_patients_api.py
│   ├── test_appointments_api.py
│   ├── test_queues_api.py
│   ├── test_encounters_api.py
│   ├── test_prescriptions_api.py
│   └── test_documents_api.py
├── security/
│   ├── test_rbac_boundaries.py
│   ├── test_patient_data_isolation.py
│   ├── test_idor_protection.py
│   └── test_consent_access_control.py
├── concurrency/
│   └── test_queue_postgres_concurrency.py
└── workflows/
    ├── test_patient_workflow.py
    ├── test_doctor_workflow.py
    └── test_staff_workflow.py
```

---

## 3. Test Execution Command Line

```bash
# Ensure Docker PostgreSQL integration database is running
docker-compose up -d postgres redis

# Run full test suite against PostgreSQL
pytest -v tests/

# Run concurrency tests explicitly
pytest -v tests/concurrency/

# Run security & authorization tests
pytest -v tests/security/
```
