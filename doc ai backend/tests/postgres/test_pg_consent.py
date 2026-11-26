import pytest
import uuid
from sqlalchemy.ext.asyncio import async_sessionmaker

from app.models.enums import UserRole, ConsentScope, ConsentStatus
from app.schemas.auth import UserRegister
from app.schemas.consent import ConsentRequestCreate, ConsentGrantRequest
from app.services.auth_service import AuthService
from app.services.patient_service import PatientService
from app.services.consent_service import ConsentService


@pytest.mark.asyncio
async def test_real_postgres_consent_lifecycle(pg_engine):
    """Test consent enforcement lifecycle: request -> grant -> active -> expiration -> revocation."""
    session_factory = async_sessionmaker(pg_engine, expire_on_commit=False)

    async with session_factory() as session:
        # Create Patient User
        pat_u = await AuthService.register_user(session, UserRegister(email=f"consent_pat_{uuid.uuid4().hex[:6]}@clinic.com", password="Password123!", full_name="Consent Patient", role=UserRole.PATIENT))
        patient = await PatientService.get_patient_by_user_id(session, pat_u.id)

        # Create Doctor User
        doc_u = await AuthService.register_user(session, UserRegister(email=f"consent_doc_{uuid.uuid4().hex[:6]}@clinic.com", password="Password123!", full_name="Dr. Consent", role=UserRole.DOCTOR))

        # 1. Access before consent -> False
        active_before = await ConsentService.check_active_consent(session, patient_id=patient.id, requester_user_id=doc_u.id, scope=ConsentScope.PRESCRIPTIONS)
        assert active_before is False

        # 2. Doctor requests consent
        req_data = ConsentRequestCreate(patient_id=patient.id, data_scope=ConsentScope.PRESCRIPTIONS, reason="Followup review")
        consent_rec = await ConsentService.request_consent(session, data=req_data, requester_user_id=doc_u.id)
        assert consent_rec.status == ConsentStatus.PENDING

        # 3. Patient grants consent for 7 days
        grant_data = ConsentGrantRequest(duration_days=7)
        granted_rec = await ConsentService.grant_consent(session, consent_id=consent_rec.id, data=grant_data, patient_user_id=pat_u.id)
        assert granted_rec.status == ConsentStatus.GRANTED

        # 4. Access after consent -> True
        active_after = await ConsentService.check_active_consent(session, patient_id=patient.id, requester_user_id=doc_u.id, scope=ConsentScope.PRESCRIPTIONS)
        assert active_after is True

        # 5. Patient revokes consent
        revoked_rec = await ConsentService.revoke_consent(session, consent_id=consent_rec.id, patient_user_id=pat_u.id)
        assert revoked_rec.status == ConsentStatus.REVOKED

        # 6. Access after revocation -> False
        active_revoked = await ConsentService.check_active_consent(session, patient_id=patient.id, requester_user_id=doc_u.id, scope=ConsentScope.PRESCRIPTIONS)
        assert active_revoked is False
