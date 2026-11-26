from fastapi import APIRouter

from app.api.v1.auth import router as auth_router
from app.api.v1.patients import router as patients_router
from app.api.v1.clinics import router as clinics_router
from app.api.v1.doctors import router as doctors_router
from app.api.v1.appointments import router as appointments_router
from app.api.v1.queues import router as queues_router
from app.api.v1.ws import router as ws_router
from app.api.v1.encounters import router as encounters_router
from app.api.v1.prescriptions import router as prescriptions_router
from app.api.v1.documents import router as documents_router
from app.api.v1.consent import router as consent_router
from app.api.v1.admin import router as admin_router
from app.api.v1.health import router as health_router

api_v1_router = APIRouter()

api_v1_router.include_router(auth_router)
api_v1_router.include_router(patients_router)
api_v1_router.include_router(clinics_router)
api_v1_router.include_router(doctors_router)
api_v1_router.include_router(appointments_router)
api_v1_router.include_router(queues_router)
api_v1_router.include_router(ws_router)
api_v1_router.include_router(encounters_router)
api_v1_router.include_router(prescriptions_router)
api_v1_router.include_router(documents_router)
api_v1_router.include_router(consent_router)
api_v1_router.include_router(admin_router)
api_v1_router.include_router(health_router)
