"""
CarePoint Healthcare Platform — Database Cleanup and Canonical Development Provisioner
Sets up EXACTLY:
- 1 CLINIC: CarePoint Main Medical Center
- 5 DEPARTMENTS: General Medicine, General Surgery, Cardiology, Neurology, Pediatrics
- 1 ADMIN: admin@carepoint.local / Admin@12345
- 1 STAFF: staff@carepoint.local / Staff@12345
- 1 PATIENT: patient@carepoint.local / Patient@12345
- 5 DOCTORS:
  1. doctor@carepoint.local / Doctor@12345 - Dr. Gregory House (Internal Medicine)
  2. dr.grey@carepoint.local / Doctor@12345 - Dr. Meredith Grey (General Surgery)
  3. dr.watson@carepoint.local / Doctor@12345 - Dr. John Watson (Cardiology)
  4. dr.strange@carepoint.local / Doctor@12345 - Dr. Stephen Strange (Neurology)
  5. dr.mccoy@carepoint.local / Doctor@12345 - Dr. Leonard McCoy (Pediatrics)
"""

import asyncio
import uuid
from datetime import time, date, datetime, timezone
import asyncpg

from app.core.config import settings
from app.core.security import hash_password


DEPARTMENTS_CONFIG = [
    {"name": "General Medicine", "code": "GEN-MED"},
    {"name": "General Surgery", "code": "SURG"},
    {"name": "Cardiology", "code": "CARD"},
    {"name": "Neurology", "code": "NEURO"},
    {"name": "Pediatrics", "code": "PED"},
]

DOCTORS_CONFIG = [
    {
        "email": "doctor@carepoint.local",
        "password": "Doctor@12345",
        "full_name": "Dr. Gregory House",
        "license_number": "MED-HOUSE-001",
        "specialization": "Internal Medicine & Diagnostics",
        "consultation_fee": 150,
        "dept_code": "GEN-MED",
    },
    {
        "email": "dr.grey@carepoint.local",
        "password": "Doctor@12345",
        "full_name": "Dr. Meredith Grey",
        "license_number": "MED-GREY-002",
        "specialization": "General Surgery",
        "consultation_fee": 200,
        "dept_code": "SURG",
    },
    {
        "email": "dr.watson@carepoint.local",
        "password": "Doctor@12345",
        "full_name": "Dr. John Watson",
        "license_number": "MED-WATSON-003",
        "specialization": "Cardiology",
        "consultation_fee": 175,
        "dept_code": "CARD",
    },
    {
        "email": "dr.strange@carepoint.local",
        "password": "Doctor@12345",
        "full_name": "Dr. Stephen Strange",
        "license_number": "MED-STRANGE-004",
        "specialization": "Neurology & Neurosurgery",
        "consultation_fee": 250,
        "dept_code": "NEURO",
    },
    {
        "email": "dr.mccoy@carepoint.local",
        "password": "Doctor@12345",
        "full_name": "Dr. Leonard McCoy",
        "license_number": "MED-MCCOY-005",
        "specialization": "Pediatrics & Family Medicine",
        "consultation_fee": 140,
        "dept_code": "PED",
    },
]


async def seed_clean_database():
    conn = await asyncpg.connect(
        user=settings.POSTGRES_USER,
        password=settings.POSTGRES_PASSWORD,
        host=settings.POSTGRES_SERVER,
        port=settings.POSTGRES_PORT,
        database=settings.POSTGRES_DB,
    )
    print("Connected to PostgreSQL database:", settings.POSTGRES_DB)

    try:
        # ---------------------------------------------------------------------
        # 1. CLEAN UP ALL TRANSIENT/TEST DATA SAFELY
        # ---------------------------------------------------------------------
        print("Cleaning up database records...")
        await conn.execute("DELETE FROM prescription_items")
        await conn.execute("DELETE FROM prescriptions")
        await conn.execute("DELETE FROM encounters")
        await conn.execute("DELETE FROM queue_entries")
        await conn.execute("DELETE FROM appointments")
        await conn.execute("DELETE FROM medical_documents")
        await conn.execute("DELETE FROM doctor_availabilities")
        await conn.execute("DELETE FROM consent_records")
        await conn.execute("DELETE FROM user_sessions")
        await conn.execute("DELETE FROM audit_logs")
        await conn.execute("DELETE FROM staff_members")
        await conn.execute("DELETE FROM doctors")
        await conn.execute("DELETE FROM patients")
        await conn.execute("DELETE FROM departments")
        await conn.execute("DELETE FROM clinics")
        await conn.execute("DELETE FROM users")

        # ---------------------------------------------------------------------
        # 2. ENSURE EXACTLY 1 CLINIC
        # ---------------------------------------------------------------------
        clinic_id = uuid.uuid4()
        await conn.execute(
            """
            INSERT INTO clinics (id, name, address, phone, is_active, created_at, updated_at)
            VALUES ($1, $2, $3, $4, $5, NOW(), NOW())
            """,
            clinic_id,
            "CarePoint Main Medical Center",
            "100 Medical Center Way, Suite 400",
            "555-010-0000",
            True,
        )

        print(f"✅ Clinic Verified: CarePoint Main Medical Center ({clinic_id})")

        # ---------------------------------------------------------------------
        # 3. ENSURE EXACTLY 5 DEPARTMENTS
        # ---------------------------------------------------------------------
        dept_map = {}
        for dept in DEPARTMENTS_CONFIG:
            dept_row = await conn.fetchrow(
                "SELECT id FROM departments WHERE clinic_id = $1 AND code = $2",
                clinic_id,
                dept["code"],
            )
            if not dept_row:
                dept_id = uuid.uuid4()
                await conn.execute(
                    """
                    INSERT INTO departments (id, clinic_id, name, code, is_active, created_at, updated_at)
                    VALUES ($1, $2, $3, $4, $5, NOW(), NOW())
                    """,
                    dept_id,
                    clinic_id,
                    dept["name"],
                    dept["code"],
                    True,
                )
            else:
                dept_id = dept_row["id"]
                await conn.execute(
                    "UPDATE departments SET name = $1 WHERE id = $2",
                    dept["name"],
                    dept_id,
                )
            dept_map[dept["code"]] = dept_id

        # Delete any extra departments not in the 5
        await conn.execute(
            "DELETE FROM departments WHERE clinic_id = $1 AND code != ALL($2::text[])",
            clinic_id,
            [d["code"] for d in DEPARTMENTS_CONFIG],
        )
        print(f"✅ 5 Departments Verified: {list(dept_map.keys())}")

        # ---------------------------------------------------------------------
        # 4. PROVISION ADMIN ACCOUNT
        # ---------------------------------------------------------------------
        admin_email = "admin@carepoint.local"
        admin_pw_hash = hash_password("Admin@12345")
        admin_user = await conn.fetchrow("SELECT id FROM users WHERE email = $1", admin_email)
        if not admin_user:
            admin_id = uuid.uuid4()
            await conn.execute(
                """
                INSERT INTO users (id, email, password_hash, role, is_active, is_locked, login_attempts, created_at, updated_at)
                VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())
                """,
                admin_id,
                admin_email,
                admin_pw_hash,
                "ADMIN",
                True,
                False,
                0,
            )
        else:
            admin_id = admin_user["id"]
            await conn.execute(
                "UPDATE users SET password_hash = $1, role = 'ADMIN', is_active = True, is_locked = False, login_attempts = 0, updated_at = NOW() WHERE id = $2",
                admin_pw_hash,
                admin_id,
            )
        print(f"✅ Admin Account Verified: {admin_email}")

        # ---------------------------------------------------------------------
        # 5. PROVISION STAFF ACCOUNT
        # ---------------------------------------------------------------------
        staff_email = "staff@carepoint.local"
        staff_pw_hash = hash_password("Staff@12345")
        staff_user = await conn.fetchrow("SELECT id FROM users WHERE email = $1", staff_email)
        if not staff_user:
            staff_user_id = uuid.uuid4()
            await conn.execute(
                """
                INSERT INTO users (id, email, password_hash, role, is_active, is_locked, login_attempts, created_at, updated_at)
                VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())
                """,
                staff_user_id,
                staff_email,
                staff_pw_hash,
                "STAFF",
                True,
                False,
                0,
            )
        else:
            staff_user_id = staff_user["id"]
            await conn.execute(
                "UPDATE users SET password_hash = $1, role = 'STAFF', is_active = True, is_locked = False, login_attempts = 0, updated_at = NOW() WHERE id = $2",
                staff_pw_hash,
                staff_user_id,
            )

        staff_profile = await conn.fetchrow("SELECT id FROM staff_members WHERE user_id = $1", staff_user_id)
        if not staff_profile:
            await conn.execute(
                """
                INSERT INTO staff_members (id, user_id, clinic_id, department_id, full_name, employee_id, created_at, updated_at)
                VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW())
                """,
                uuid.uuid4(),
                staff_user_id,
                clinic_id,
                dept_map["GEN-MED"],
                "Sarah Jenkins",
                "STAFF-LOCAL-001",
            )
        else:
            await conn.execute(
                """
                UPDATE staff_members
                SET clinic_id = $1, department_id = $2, full_name = 'Sarah Jenkins', employee_id = 'STAFF-LOCAL-001', updated_at = NOW()
                WHERE user_id = $3
                """,
                clinic_id,
                dept_map["GEN-MED"],
                staff_user_id,
            )
        print(f"✅ Staff Account Verified: {staff_email}")

        # ---------------------------------------------------------------------
        # 6. PROVISION PATIENT ACCOUNT
        # ---------------------------------------------------------------------
        pat_email = "patient@carepoint.local"
        pat_pw_hash = hash_password("Patient@12345")
        pat_user = await conn.fetchrow("SELECT id FROM users WHERE email = $1", pat_email)
        if not pat_user:
            pat_user_id = uuid.uuid4()
            await conn.execute(
                """
                INSERT INTO users (id, email, password_hash, role, is_active, is_locked, login_attempts, created_at, updated_at)
                VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())
                """,
                pat_user_id,
                pat_email,
                pat_pw_hash,
                "PATIENT",
                True,
                False,
                0,
            )
        else:
            pat_user_id = pat_user["id"]
            await conn.execute(
                "UPDATE users SET password_hash = $1, role = 'PATIENT', is_active = True, is_locked = False, login_attempts = 0, updated_at = NOW() WHERE id = $2",
                pat_pw_hash,
                pat_user_id,
            )

        pat_profile = await conn.fetchrow("SELECT id FROM patients WHERE user_id = $1", pat_user_id)
        if not pat_profile:
            await conn.execute(
                """
                INSERT INTO patients (id, user_id, full_name, dob, gender, phone, created_at, updated_at)
                VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW())
                """,
                uuid.uuid4(),
                pat_user_id,
                "John Doe",
                date(1985, 5, 15),
                "MALE",
                "555-019-2834",
            )
        else:
            await conn.execute(
                """
                UPDATE patients
                SET full_name = 'John Doe', dob = $1, gender = 'MALE', phone = '555-019-2834', updated_at = NOW()
                WHERE user_id = $2
                """,
                date(1985, 5, 15),
                pat_user_id,
            )
        print(f"✅ Patient Account Verified: {pat_email}")

        # ---------------------------------------------------------------------
        # 7. PROVISION 5 DOCTOR ACCOUNTS & PROFILES
        # ---------------------------------------------------------------------
        for doc_cfg in DOCTORS_CONFIG:
            d_email = doc_cfg["email"]
            d_pw_hash = hash_password(doc_cfg["password"])
            d_user = await conn.fetchrow("SELECT id FROM users WHERE email = $1", d_email)
            if not d_user:
                d_user_id = uuid.uuid4()
                await conn.execute(
                    """
                    INSERT INTO users (id, email, password_hash, role, is_active, is_locked, login_attempts, created_at, updated_at)
                    VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())
                    """,
                    d_user_id,
                    d_email,
                    d_pw_hash,
                    "DOCTOR",
                    True,
                    False,
                    0,
                )
            else:
                d_user_id = d_user["id"]
                await conn.execute(
                    "UPDATE users SET password_hash = $1, role = 'DOCTOR', is_active = True, is_locked = False, login_attempts = 0, updated_at = NOW() WHERE id = $2",
                    d_pw_hash,
                    d_user_id,
                )

            d_dept_id = dept_map[doc_cfg["dept_code"]]
            doc_profile = await conn.fetchrow("SELECT id FROM doctors WHERE user_id = $1", d_user_id)
            if not doc_profile:
                d_profile_id = uuid.uuid4()
                await conn.execute(
                    """
                    INSERT INTO doctors (id, user_id, clinic_id, department_id, full_name, license_number, specialization, consultation_fee, created_at, updated_at)
                    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW(), NOW())
                    """,
                    d_profile_id,
                    d_user_id,
                    clinic_id,
                    d_dept_id,
                    doc_cfg["full_name"],
                    doc_cfg["license_number"],
                    doc_cfg["specialization"],
                    doc_cfg["consultation_fee"],
                )
            else:
                d_profile_id = doc_profile["id"]
                await conn.execute(
                    """
                    UPDATE doctors
                    SET clinic_id = $1, department_id = $2, full_name = $3, license_number = $4, specialization = $5, consultation_fee = $6, updated_at = NOW()
                    WHERE user_id = $7
                    """,
                    clinic_id,
                    d_dept_id,
                    doc_cfg["full_name"],
                    doc_cfg["license_number"],
                    doc_cfg["specialization"],
                    doc_cfg["consultation_fee"],
                    d_user_id,
                )

            # Ensure weekly availability for Doctor (Mon-Fri 09:00 - 17:00)
            await conn.execute("DELETE FROM doctor_availabilities WHERE doctor_id = $1", d_profile_id)
            for day in range(5):
                await conn.execute(
                    """
                    INSERT INTO doctor_availabilities (id, doctor_id, clinic_id, day_of_week, start_time, end_time, slot_duration_minutes, created_at, updated_at)
                    VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())
                    """,
                    uuid.uuid4(),
                    d_profile_id,
                    clinic_id,
                    day,
                    time(9, 0),
                    time(17, 0),
                    15,
                )

            print(f"  ✅ Doctor Verified: {doc_cfg['full_name']} ({d_email}) in {doc_cfg['dept_code']}")

        # ---------------------------------------------------------------------
        # 8. AUDIT DATABASE COUNTS
        # ---------------------------------------------------------------------
        clinic_count = await conn.fetchval("SELECT count(*) FROM clinics")
        dept_count = await conn.fetchval("SELECT count(*) FROM departments")
        admin_count = await conn.fetchval("SELECT count(*) FROM users WHERE role = 'ADMIN'")
        staff_count = await conn.fetchval("SELECT count(*) FROM users WHERE role = 'STAFF'")
        patient_count = await conn.fetchval("SELECT count(*) FROM users WHERE role = 'PATIENT'")
        doctor_count = await conn.fetchval("SELECT count(*) FROM users WHERE role = 'DOCTOR'")
        doc_profile_count = await conn.fetchval("SELECT count(*) FROM doctors")

        print("\n==================================================")
        print("📊 FINAL DATABASE RECORD AUDIT COUNTS")
        print("==================================================")
        print(f"Clinics:              {clinic_count} (Expected: 1)")
        print(f"Departments:          {dept_count} (Expected: 5)")
        print(f"Admin Users:          {admin_count} (Expected: 1)")
        print(f"Staff Users:          {staff_count} (Expected: 1)")
        print(f"Patient Users:        {patient_count} (Expected: 1)")
        print(f"Doctor Users:         {doctor_count} (Expected: 5)")
        print(f"Doctor Profiles:      {doc_profile_count} (Expected: 5)")
        print("==================================================\n")

        assert clinic_count == 1, f"Expected 1 clinic, got {clinic_count}"
        assert dept_count == 5, f"Expected 5 departments, got {dept_count}"
        assert admin_count == 1, f"Expected 1 admin, got {admin_count}"
        assert staff_count == 1, f"Expected 1 staff, got {staff_count}"
        assert patient_count == 1, f"Expected 1 patient, got {patient_count}"
        assert doctor_count == 5, f"Expected 5 doctor users, got {doctor_count}"
        assert doc_profile_count == 5, f"Expected 5 doctor profiles, got {doc_profile_count}"

        print("🎉 DATABASE PROVISIONING & CLEANUP COMPLETED SUCCESSFULLY WITH 100% ACCURACY!")

    finally:
        await conn.close()


if __name__ == "__main__":
    asyncio.run(seed_clean_database())
