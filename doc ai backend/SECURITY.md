# Security & Compliance Specification — Digital Clinic Operations

## 1. Security Architecture Principles

Healthcare backend security is non-negotiable. The Digital Clinic Operations Platform strictly enforces **Privacy-by-Design**, **Zero Trust Principles**, and **Defensive In-Depth**.

---

## 2. Authentication & Session Revocation Architecture

### Token & Session Lifecycle Specifications:
1. **Access Tokens**:
   - Short TTL: **15 minutes**.
   - Cryptographically signed JWT containing `user_id`, `role`, `session_id`, `token_type="access"`.
   - Statutory validation check: Signature verification AND active session lookup in Redis (`EXISTS session:{session_id}`).
2. **Refresh Tokens & Session Management**:
   - Long TTL: **7 days**.
   - Every login creates a database record in `user_sessions` and an active key in Redis.
   - **Refresh Token Rotation & Reuse Detection**:
     - Refreshing an access token yields a NEW refresh token and invalidates the previous refresh token.
     - If a previously used/revoked refresh token is presented, the system detects a potential token theft attack and IMMEDIATELY revokes the entire `session_family_id` (invalidating all sessions for that user).
3. **Instant Logout & Revocation**:
   - Calling `POST /api/v1/auth/logout` invalidates the `session_id` in Redis (`DEL session:{session_id}`) and sets `revoked_at = NOW()` in `user_sessions`.
4. **Password Change & Security Events**:
   - Changing a password, disabling an account, or locking an account immediately executes a Redis key wildcard scan/delete for all active sessions of `user_id` (`DEL user:sessions:{user_id}:*`). All outstanding access tokens for that user fail session validation instantly.
5. **Password Hashing**:
   - Argon2id with high memory cost factor (`argon2-cffi`). Passwords are never logged or stored in plain text.
6. **Account Lock & Rate Limiting**:
   - 5 consecutive failed login attempts lock the account for 15 minutes.
   - Redis-backed rate limiting per IP / User ID.

---

## 3. Authorization (RBAC + Contextual Access Control)

### Role-Based Access Control (RBAC):
- **PATIENT**: Access own profile, appointments, medical timeline, grant/revoke consent, view uploaded files.
- **DOCTOR**: View scheduled appointments, live queue, manage encounters & prescriptions, access patient records (gated by consent/active appointment).
- **STAFF**: Manage clinic schedule, check-in patients, manage queue tokens, mark no-show/late.
- **ADMIN**: Platform configuration, clinic/user management, view audit logs.

### Contextual Access Control (ABAC/Consent):
- A doctor CANNOT access a patient's historical records unless:
  1. The doctor has an ACTIVE appointment or encounter with the patient today, OR
  2. The patient has granted explicit active CONSENT to the doctor/clinic.
- Patients CANNOT edit clinician-authored medical records (`Encounters`, `Prescriptions`).

---

## 4. Medical Document Security & Private S3 Storage

1. **Bucket Privacy**: S3 / MinIO buckets are completely PRIVATE with public access blocked.
2. **Direct Uploads**: Uploads use short-lived S3 pre-signed PUT URLs generated after MIME, extension, and file size checks.
3. **Checksum Verification**: Client sends SHA-256 hash; backend verifies file integrity.
4. **Downloads**: Access requires explicit authorization check; backend issues pre-signed GET URLs valid for 5 minutes maximum.

---

## 5. Audit Trail & Non-Repudiation

All sensitive actions generate append-only logs in `audit_logs`:
- Medical record views
- Prescription creation
- Consent grants & revocations
- User role modifications
- Authorization failure attempts

Audit logs cannot be modified or deleted via standard application APIs.
