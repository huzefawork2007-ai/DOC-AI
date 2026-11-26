from typing import Dict, Any
from app.models.patient import Patient
from app.models.clinic import Doctor
from app.models.appointment import Appointment
from app.models.encounter import Encounter


class FHIRMapper:
    """Interface mapper translating internal domain models into standard FHIR R4 JSON resources."""

    @staticmethod
    def patient_to_fhir(patient: Patient) -> Dict[str, Any]:
        return {
            "resourceType": "Patient",
            "id": str(patient.id),
            "name": [{"text": patient.full_name}],
            "gender": patient.gender.lower() if patient.gender else "unknown",
            "birthDate": patient.dob.isoformat() if patient.dob else None,
            "telecom": [{"system": "phone", "value": patient.phone}],
        }

    @staticmethod
    def doctor_to_practitioner(doctor: Doctor) -> Dict[str, Any]:
        return {
            "resourceType": "Practitioner",
            "id": str(doctor.id),
            "identifier": [{"system": "license", "value": doctor.license_number}],
            "name": [{"text": doctor.full_name}],
        }

    @staticmethod
    def appointment_to_fhir(appointment: Appointment) -> Dict[str, Any]:
        return {
            "resourceType": "Appointment",
            "id": str(appointment.id),
            "status": appointment.status.value.lower(),
            "start": appointment.scheduled_start.isoformat(),
            "end": appointment.scheduled_end.isoformat(),
            "participant": [
                {"actor": {"reference": f"Patient/{appointment.patient_id}"}, "status": "accepted"},
                {"actor": {"reference": f"Practitioner/{appointment.doctor_id}"}, "status": "accepted"},
            ],
        }

    @staticmethod
    def encounter_to_fhir(encounter: Encounter) -> Dict[str, Any]:
        return {
            "resourceType": "Encounter",
            "id": str(encounter.id),
            "status": "finished",
            "subject": {"reference": f"Patient/{encounter.patient_id}"},
            "participant": [{"individual": {"reference": f"Practitioner/{encounter.doctor_id}"}}],
            "reasonCode": [{"text": encounter.chief_complaint}],
        }
