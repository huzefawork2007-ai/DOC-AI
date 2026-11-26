# DOC-AI: Digital Clinic Operations & Patient Care Platform

[![FastAPI](https://img.shields.io/badge/FastAPI-0.111+-009688.svg?style=flat&logo=FastAPI&logoColor=white)](https://fastapi.tiangolo.com)
[![React](https://img.shields.io/badge/React-19-61DAFB.svg?style=flat&logo=React&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6.svg?style=flat&logo=TypeScript&logoColor=white)](https://www.typescriptlang.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1.svg?style=flat&logo=PostgreSQL&logoColor=white)](https://www.postgresql.org/)
[![Redis](https://img.shields.io/badge/Redis-7-DC382D.svg?style=flat&logo=Redis&logoColor=white)](https://redis.io/)
[![TailwindCSS](https://img.shields.io/badge/TailwindCSS-v4-06B6D4.svg?style=flat&logo=TailwindCSS&logoColor=white)](https://tailwindcss.com/)

**DOC-AI** is an enterprise-grade, modular monolith healthcare operating system designed to digitize outpatient clinical workflows. It features live queue token management, role-based contextual access, consultation note recording, structured e-prescriptions, consent-gated medical record exchange, and private document storage.

---

## 📌 University Submission & Documentation
- **Project Technical File Reference**: [PROJECT_PRACTICAL_TECHNICAL_FILE_REFERENCE.md](./PROJECT_PRACTICAL_TECHNICAL_FILE_REFERENCE.md)
  *(Feed this file into any AI or use directly for your college Project Report, Synopsis, and Viva Voce preparation)*
- **System Architecture**: [doc ai backend/ARCHITECTURE.md](./doc%20ai%20backend/ARCHITECTURE.md)
- **Database Schema & Constraints**: [doc ai backend/DATABASE.md](./doc%20ai%20backend/DATABASE.md)
- **API Specification**: [doc ai backend/API.md](./doc%20ai%20backend/API.md)
- **Clinical Workflow Verification**: [CLINICAL_WORKFLOW_INTEGRATION_REPORT.md](./CLINICAL_WORKFLOW_INTEGRATION_REPORT.md)
- **Security & RBAC Matrix**: [ROLE_PERMISSION_MATRIX.md](./ROLE_PERMISSION_MATRIX.md)

---

## 🚀 Key Modules & Capabilities

1. **Authentication & Session Lifecycle**:
   - Short-lived JWT access tokens (15 mins) with refresh token rotation (7 days).
   - Redis-backed real-time session revocation and reuse detection.
2. **Multi-Role Portal (RBAC)**:
   - Dedicated portal views for **Patient**, **Doctor**, **Clinic Staff / Receptionist**, and **Administrator**.
3. **Smart Concurrency-Safe Queue Engine**:
   - Row-level lock (`FOR UPDATE SKIP LOCKED`) token assignment.
   - Prevents race conditions during simultaneous walk-ins and appointments.
   - Real-time updates delivered to patients via WebSockets.
4. **Clinical Consultations & E-Prescriptions**:
   - Structured diagnostic recording (vitals, chief complaints, observations).
   - Immutable clinician-verified records vs unverified patient-submitted data.
   - Digital prescription generation with dosage, frequency, and instructions.
5. **Consent-Gated Document Management**:
   - Secure MinIO / S3 private object storage with SHA-256 integrity checksums.
   - Time-bound, granular patient consent management.
6. **Immutable Audit Trail**:
   - Append-only security audit log recording every sensitive medical data access.

---

## 🛠️ Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons, React Router DOM v7 |
| **Backend** | Python 3.12+, FastAPI, SQLAlchemy 2.0 Async, Pydantic v2, Alembic |
| **Database** | PostgreSQL 16 (Row-Level Locking, Check Constraints, JSONB) |
| **Caching & Messaging** | Redis 7 (Session Store, Token Blacklist, WebSocket Pub/Sub) |
| **Object Storage** | MinIO / AWS S3 (Pre-signed URL generation, MIME validation) |
| **Containerization** | Docker, Docker Compose |

---

## ⚙️ Quick Start Guide

### 1. Prerequisites
- Docker & Docker Compose
- Python 3.12+
- Node.js 20+

### 2. Start PostgreSQL & Redis Services
```bash
cd "doc ai backend"
docker-compose up -d postgres redis
```

### 3. Setup & Start Backend
```bash
cd "doc ai backend"
python -m venv .venv
source .venv/bin/activate # On Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```
Backend API will be live at `http://localhost:8000` (Docs at `http://localhost:8000/docs`).

### 4. Setup & Start Frontend
```bash
cd "../Doc frontend"
npm install
npm run dev
```
Frontend Portal will be live at `http://localhost:3001`.

---

## 🧪 Testing & Verification
```bash
cd "doc ai backend"
pytest -v tests/
```
All clinical workflows, concurrency tests, and authentication lifecycle tests run against real PostgreSQL and Redis containers.

---

## 📄 License
Academic and Educational Use - Developed for University Project Submission.
