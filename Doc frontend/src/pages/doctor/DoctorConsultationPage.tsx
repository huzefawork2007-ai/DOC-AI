import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { DoctorService } from '../../services/doctorService';
import { PatientService } from '../../services/patientService';
import { QueueService } from '../../services/queueService';
import { EncounterService } from '../../services/encounterService';
import { DocumentService } from '../../services/documentService';
import { ConsentService } from '../../services/consentService';
import { PrescriptionService, PrescriptionItemPayload } from '../../services/prescriptionService';
import { AuthService } from '../../services/authService';
import { DoctorResponse, PatientResponse, EncounterResponse, LiveQueueSummary, QueueEntryResponse, DocumentResponse } from '../../types';
import { ApiError } from '../../services/apiClient';

interface FormMedicationItem {
  medication_name: string;
  dosage: string;
  route: string;
  frequency: string;
  duration_days: number;
  instructions?: string;
}

export const DoctorConsultationPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const patientIdParam = searchParams.get('patientId');
  const entryIdParam = searchParams.get('entryId');

  const currentUser = AuthService.getCurrentUser();
  const [doctor, setDoctor] = useState<DoctorResponse | null>(null);
  const [selectedPatient, setSelectedPatient] = useState<PatientResponse | null>(null);
  const [pastEncounters, setPastEncounters] = useState<EncounterResponse[]>([]);
  const [patientDocs, setPatientDocs] = useState<DocumentResponse[]>([]);
  const [activeQueueEntry, setActiveQueueEntry] = useState<QueueEntryResponse | null>(null);

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [consentRequestedNotice, setConsentRequestedNotice] = useState<string | null>(null);
  const [completedSuccess, setCompletedSuccess] = useState<boolean>(false);

  // Form states
  const [chiefComplaint, setChiefComplaint] = useState('Persistent sinus headache and nasal congestion for 3 days.');
  const [bp, setBp] = useState('120/80');
  const [heartRate, setHeartRate] = useState('78 bpm');
  const [temp, setTemp] = useState('98.8 °F');
  const [spO2, setSpO2] = useState('98%');
  const [weight, setWeight] = useState('74 kg');

  const [clinicalFindings, setClinicalFindings] = useState('Sinus tenderness on frontal palpation. Pharynx mildly erythematous.');
  const [diagnosis, setDiagnosis] = useState('Acute Frontal Sinusitis (J01.1)');
  const [treatmentPlan, setTreatmentPlan] = useState('Hydration, nasal saline rinse, oral antihistamine and decongestant for 5 days.');
  const [followupNotes, setFollowupNotes] = useState('Review in 7 days if symptoms persist.');

  // Prescriptions list
  const [prescriptions, setPrescriptions] = useState<FormMedicationItem[]>([
    { medication_name: 'Amoxicillin-Clavulanate 625mg', dosage: '1 tab', route: 'ORAL', frequency: 'Twice daily after meals', duration_days: 5 },
    { medication_name: 'Cetirizine 10mg', dosage: '1 tab', route: 'ORAL', frequency: 'Once daily at bedtime', duration_days: 7 },
  ]);

  const [medName, setMedName] = useState('');
  const [medDosage, setMedDosage] = useState('');
  const [medRoute, setMedRoute] = useState('ORAL');
  const [medFreq, setMedFreq] = useState('Once daily');
  const [medDurationDays, setMedDurationDays] = useState<number>(5);

  useEffect(() => {
    let isMounted = true;

    const initialize = async () => {
      setIsLoading(true);
      setErrorMessage(null);
      try {
        const docs = await DoctorService.listDoctors();
        if (!isMounted) return;

        const activeDoc = (currentUser ? docs.find((d) => d.user_id === currentUser.id) : null) || docs[0];
        setDoctor(activeDoc);

        let targetPatientId = patientIdParam;

        if (activeDoc) {
          const queueSummary: LiveQueueSummary = await QueueService.getLiveQueue(activeDoc.clinic_id, activeDoc.id);
          if (isMounted && queueSummary.entries.length > 0) {
            const entry = entryIdParam 
              ? queueSummary.entries.find((e) => e.id === entryIdParam)
              : queueSummary.entries.find((e) => e.status === 'IN_CONSULTATION' || e.status === 'CALLED') || queueSummary.entries[0];
            
            if (entry) {
              setActiveQueueEntry(entry);
              if (!targetPatientId) targetPatientId = entry.patient_id;
            }
          }
        }

        if (targetPatientId) {
          const [pat, encs, docs] = await Promise.all([
            PatientService.getPatientById(targetPatientId),
            EncounterService.getPatientEncounters(targetPatientId).catch(() => []),
            DocumentService.getPatientDocuments(targetPatientId).catch(() => []),
          ]);
          if (isMounted) {
            setSelectedPatient(pat);
            setPastEncounters(encs);
            setPatientDocs(docs);
          }
        }
      } catch (err: any) {
        if (isMounted) {
          setErrorMessage(err.message || 'Failed to initialize consultation workspace.');
        }
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    initialize();

    return () => {
      isMounted = false;
    };
  }, [patientIdParam, entryIdParam]);

  const handleAddMedication = (e: React.FormEvent) => {
    e.preventDefault();
    if (!medName.trim()) return;
    setPrescriptions([
      ...prescriptions,
      {
        medication_name: medName.trim(),
        dosage: medDosage.trim() || '1 tab',
        route: medRoute,
        frequency: medFreq,
        duration_days: Number(medDurationDays) || 5,
      },
    ]);
    setMedName('');
    setMedDosage('');
  };

  const handleRemoveMed = (idx: number) => {
    setPrescriptions(prescriptions.filter((_, i) => i !== idx));
  };

  const handleDownloadDoc = async (doc: DocumentResponse) => {
    try {
      const { download_url } = await DocumentService.getDownloadUrl(doc.id);
      window.open(download_url, '_blank', 'noopener,noreferrer');
    } catch (err: any) {
      if (err.message?.includes('consent') || err.message?.includes('CONSENT') || err.status === 403) {
        alert('Active patient consent is required to download this document. Click "Request Consent" to notify the patient.');
      } else {
        alert(`Download failed: ${err.message}`);
      }
    }
  };

  const handleRequestConsent = async () => {
    if (!selectedPatient) return;
    try {
      await ConsentService.requestConsent({
        patient_id: selectedPatient.id,
        data_scope: 'FULL_TIMELINE',
        reason: 'Clinical consultation and diagnostic scan review',
      });
      setConsentRequestedNotice('Consent request sent to patient.');
    } catch (err: any) {
      alert(`Failed to request consent: ${err.message}`);
    }
  };

  const handleCompleteConsultation = async () => {
    if (!selectedPatient || !doctor) {
      alert('Missing patient or doctor context.');
      return;
    }

    if (!chiefComplaint.trim()) {
      alert('Chief complaint is required.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      // 1. Create Encounter
      const encounter = await EncounterService.createEncounter({
        patient_id: selectedPatient.id,
        doctor_id: doctor.id,
        appointment_id: activeQueueEntry?.appointment_id || undefined,
        chief_complaint: chiefComplaint.trim(),
        vitals: {
          bp: bp.trim(),
          heart_rate: heartRate.trim(),
          temperature: temp.trim(),
          spo2: spO2.trim(),
          weight: weight.trim(),
        },
        observations: clinicalFindings.trim(),
        assessment: diagnosis.trim(),
        treatment_plan: treatmentPlan.trim(),
        followup_notes: followupNotes.trim(),
      });

      // 2. Create Prescription if medications are present
      if (prescriptions.length > 0) {
        await PrescriptionService.createPrescription({
          encounter_id: encounter.id,
          patient_id: selectedPatient.id,
          doctor_id: doctor.id,
          general_instructions: treatmentPlan.trim(),
          items: prescriptions.map((p) => ({
            medication_name: p.medication_name,
            dosage: p.dosage,
            route: p.route,
            frequency: p.frequency,
            duration_days: p.duration_days,
          })),
        });
      }

      // 3. Complete Queue Entry if active
      if (activeQueueEntry) {
        try {
          await QueueService.completeConsultation(activeQueueEntry.id);
        } catch {
          // Best effort if queue entry was already processed
        }
      }

      setCompletedSuccess(true);
      setTimeout(() => {
        navigate('/doctor/queue');
      }, 1500);
    } catch (err: any) {
      if (err instanceof ApiError) {
        setErrorMessage(`Clinical save failed: ${err.message}`);
      } else {
        setErrorMessage(err?.message || 'An unexpected error occurred.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="bg-white border border-[#D9E3EE] rounded-xl p-12 text-center space-y-3 shadow-xs">
        <div className="w-8 h-8 border-3 border-[#0B2A4A] border-t-transparent rounded-full animate-spin mx-auto"></div>
        <p className="text-xs font-bold text-[#52667A]">Loading patient clinical context and records...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto antialiased">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#102A43]">Clinical Consultation Workspace</h1>
          <p className="text-xs text-[#52667A] mt-1">
            Attending Clinician: <strong>{doctor?.full_name || 'Dr. Physician'}</strong> ({doctor?.specialization || 'General Practice'})
          </p>
        </div>

        {activeQueueEntry && (
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-[#52667A]">Active Token:</span>
            <span className="token-badge text-sm">#{activeQueueEntry.token_number}</span>
          </div>
        )}
      </div>

      {errorMessage && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-center gap-2">
          <span className="material-symbols-outlined text-rose-600">error</span>
          <span>{errorMessage}</span>
        </div>
      )}

      {completedSuccess && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-bold text-emerald-900 flex items-center gap-2 shadow-xs">
          <span className="material-symbols-outlined text-base">check_circle</span>
          Consultation saved successfully! Medical encounter persisted and queue completed. Redirecting...
        </div>
      )}

      {/* Patient Summary Header Card */}
      {selectedPatient ? (
        <div className="bg-white border border-[#D9E3EE] rounded-xl p-5 shadow-[0_2px_8px_rgba(11,42,74,0.06)] flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 rounded-xl bg-[#EEF4FA] border border-[#D9E3EE] flex items-center justify-center text-[#0B2A4A] flex-shrink-0">
              <span className="material-symbols-outlined text-3xl">person</span>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-extrabold text-[#102A43]">{selectedPatient.full_name}</h2>
                <span className="token-badge text-xs">MRN-{selectedPatient.id.slice(0, 8).toUpperCase()}</span>
              </div>
              <p className="text-xs text-[#52667A] mt-0.5">
                DOB: {selectedPatient.dob} ({selectedPatient.gender}) | Phone: {selectedPatient.phone} | Blood Group: {selectedPatient.blood_group || 'O+'}
              </p>
              <div className="flex flex-wrap gap-2 mt-2">
                <span className="text-[11px] font-bold text-[#52667A]">Reported History:</span>
                {selectedPatient.reported_histories && selectedPatient.reported_histories.length > 0 ? (
                  selectedPatient.reported_histories.map((h, i) => (
                    <span key={i} className="bg-amber-50 text-amber-900 border border-amber-200 text-[10px] font-bold px-2 py-0.5 rounded-full">
                      {h.reported_condition || h.reported_allergies || 'History on file'}
                    </span>
                  ))
                ) : (
                  <span className="text-[11px] text-[#52667A]">No self-reported medical conditions</span>
                )}
              </div>
            </div>
          </div>

          <div className="text-right flex flex-col items-start md:items-end">
            <span className="text-xs text-[#52667A]">Patient ID</span>
            <span className="text-xs font-mono font-bold text-[#0B2A4A]">{selectedPatient.id.slice(0, 13)}...</span>
          </div>
        </div>
      ) : (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-5 text-xs text-amber-800">
          No patient currently selected. Please pick a patient from the active queue.
        </div>
      )}

      {/* Main Workspace 2-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Clinical Form */}
        <div className="lg:col-span-2 space-y-6">
          {/* Vitals Recording Section */}
          <div className="bg-white border border-[#D9E3EE] rounded-xl p-5 shadow-[0_2px_8px_rgba(11,42,74,0.06)] space-y-3">
            <h3 className="text-xs font-extrabold text-[#102A43] uppercase tracking-wider flex items-center gap-2 border-b border-[#D9E3EE] pb-2">
              <span className="material-symbols-outlined text-[#0B2A4A] text-base">monitor_heart</span>
              Patient Vitals
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-[#52667A] mb-1">Blood Pressure</label>
                <input
                  type="text"
                  value={bp}
                  onChange={(e) => setBp(e.target.value)}
                  className="w-full h-9 px-2.5 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg text-xs font-bold text-[#102A43]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#52667A] mb-1">Heart Rate</label>
                <input
                  type="text"
                  value={heartRate}
                  onChange={(e) => setHeartRate(e.target.value)}
                  className="w-full h-9 px-2.5 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg text-xs font-bold text-[#102A43]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#52667A] mb-1">Temperature</label>
                <input
                  type="text"
                  value={temp}
                  onChange={(e) => setTemp(e.target.value)}
                  className="w-full h-9 px-2.5 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg text-xs font-bold text-[#102A43]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#52667A] mb-1">SpO2 Level</label>
                <input
                  type="text"
                  value={spO2}
                  onChange={(e) => setSpO2(e.target.value)}
                  className="w-full h-9 px-2.5 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg text-xs font-bold text-[#102A43]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#52667A] mb-1">Weight</label>
                <input
                  type="text"
                  value={weight}
                  onChange={(e) => setWeight(e.target.value)}
                  className="w-full h-9 px-2.5 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg text-xs font-bold text-[#102A43]"
                />
              </div>
            </div>
          </div>

          {/* Chief Complaint & Findings */}
          <div className="bg-white border border-[#D9E3EE] rounded-xl p-5 shadow-[0_2px_8px_rgba(11,42,74,0.06)] space-y-4">
            <h3 className="text-xs font-extrabold text-[#102A43] uppercase tracking-wider flex items-center gap-2 border-b border-[#D9E3EE] pb-2">
              <span className="material-symbols-outlined text-[#0B2A4A] text-base">clinical_notes</span>
              Chief Complaint & Clinical Examination
            </h3>

            <div>
              <label className="block text-xs font-semibold text-[#102A43] mb-1">Chief Complaint / Presenting Illness *</label>
              <textarea
                rows={2}
                value={chiefComplaint}
                onChange={(e) => setChiefComplaint(e.target.value)}
                className="w-full p-2.5 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg text-xs text-[#102A43] focus:ring-1 focus:ring-[#0B2A4A]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#102A43] mb-1">Clinical Findings & Observations</label>
              <textarea
                rows={2}
                value={clinicalFindings}
                onChange={(e) => setClinicalFindings(e.target.value)}
                className="w-full p-2.5 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg text-xs text-[#102A43] focus:ring-1 focus:ring-[#0B2A4A]"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#102A43] mb-1">Assessment / Primary Diagnosis (ICD)</label>
                <input
                  type="text"
                  value={diagnosis}
                  onChange={(e) => setDiagnosis(e.target.value)}
                  className="w-full h-10 px-3 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg text-xs font-bold text-[#102A43] focus:ring-1 focus:ring-[#0B2A4A]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#102A43] mb-1">Treatment Plan & Follow-up</label>
                <input
                  type="text"
                  value={treatmentPlan}
                  onChange={(e) => setTreatmentPlan(e.target.value)}
                  className="w-full h-10 px-3 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg text-xs text-[#102A43] focus:ring-1 focus:ring-[#0B2A4A]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#102A43] mb-1">Follow-up Instructions</label>
              <input
                type="text"
                value={followupNotes}
                onChange={(e) => setFollowupNotes(e.target.value)}
                className="w-full h-10 px-3 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg text-xs text-[#102A43] focus:ring-1 focus:ring-[#0B2A4A]"
              />
            </div>
          </div>

          {/* e-Prescriptions Builder */}
          <div className="bg-white border border-[#D9E3EE] rounded-xl p-5 shadow-[0_2px_8px_rgba(11,42,74,0.06)] space-y-4">
            <h3 className="text-xs font-extrabold text-[#102A43] uppercase tracking-wider flex items-center gap-2 border-b border-[#D9E3EE] pb-2">
              <span className="material-symbols-outlined text-[#0B2A4A] text-base">medication</span>
              Electronic Prescription (Rx)
            </h3>

            {/* Prescriptions List */}
            {prescriptions.length === 0 ? (
              <p className="text-xs text-[#52667A] py-2">No medications added yet.</p>
            ) : (
              <div className="space-y-2">
                {prescriptions.map((rx, idx) => (
                  <div
                    key={idx}
                    className="p-3 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg flex items-center justify-between text-xs"
                  >
                    <div>
                      <span className="font-bold text-[#102A43]">{rx.medication_name}</span>
                      <span className="text-[#52667A] ml-2">({rx.dosage}, {rx.route})</span>
                      <p className="text-[11px] text-[#52667A]">
                        {rx.frequency} • Duration: <strong>{rx.duration_days} days</strong>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveMed(idx)}
                      className="p-1 text-rose-600 hover:text-rose-800 rounded cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-base">delete</span>
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Add Medication Mini Form */}
            <div className="p-3 bg-[#EEF4FA] rounded-xl border border-[#D9E3EE] space-y-3">
              <span className="text-xs font-bold text-[#0B2A4A]">Add Medication Item</span>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                <input
                  type="text"
                  placeholder="Medicine name (e.g. Paracetamol 500mg)"
                  value={medName}
                  onChange={(e) => setMedName(e.target.value)}
                  className="sm:col-span-2 h-9 px-3 bg-white border border-[#D9E3EE] rounded-lg text-xs text-[#102A43]"
                />
                <input
                  type="text"
                  placeholder="Dosage (e.g. 1 tab)"
                  value={medDosage}
                  onChange={(e) => setMedDosage(e.target.value)}
                  className="h-9 px-3 bg-white border border-[#D9E3EE] rounded-lg text-xs text-[#102A43]"
                />
                <input
                  type="number"
                  placeholder="Days (e.g. 5)"
                  min={1}
                  value={medDurationDays}
                  onChange={(e) => setMedDurationDays(Number(e.target.value))}
                  className="h-9 px-3 bg-white border border-[#D9E3EE] rounded-lg text-xs text-[#102A43]"
                />
              </div>
              <div className="flex flex-wrap justify-between items-center gap-2">
                <div className="flex gap-2">
                  <select
                    value={medRoute}
                    onChange={(e) => setMedRoute(e.target.value)}
                    className="h-8 px-2 bg-white border border-[#D9E3EE] rounded-lg text-xs text-[#102A43]"
                  >
                    <option value="ORAL">ORAL</option>
                    <option value="INJECTION">INJECTION</option>
                    <option value="TOPICAL">TOPICAL</option>
                    <option value="INHALATION">INHALATION</option>
                  </select>
                  <select
                    value={medFreq}
                    onChange={(e) => setMedFreq(e.target.value)}
                    className="h-8 px-2 bg-white border border-[#D9E3EE] rounded-lg text-xs text-[#102A43]"
                  >
                    <option value="Once daily">Once daily</option>
                    <option value="Twice daily after meals">Twice daily after meals</option>
                    <option value="Three times daily">Three times daily</option>
                    <option value="As needed (SOS)">As needed (SOS)</option>
                  </select>
                </div>
                <button
                  type="button"
                  onClick={handleAddMedication}
                  className="px-3 py-1.5 bg-[#0B2A4A] text-white font-bold text-xs rounded-lg hover:bg-[#123B63] transition-colors cursor-pointer"
                >
                  + Add Medication
                </button>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigate('/doctor/queue')}
              className="px-5 py-2.5 bg-[#EEF4FA] text-[#0B2A4A] font-bold text-xs rounded-lg hover:bg-[#D9E3EE] transition-colors border border-[#D9E3EE] cursor-pointer"
            >
              Cancel / Back to Queue
            </button>
            <button
              type="button"
              disabled={isSubmitting || !selectedPatient}
              onClick={handleCompleteConsultation}
              className="px-6 py-2.5 bg-emerald-600 text-white font-bold text-xs rounded-lg hover:bg-emerald-700 transition-colors shadow-xs flex items-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {isSubmitting ? (
                <>
                  <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                  <span>Persisting Encounter...</span>
                </>
              ) : (
                <>
                  <span className="material-symbols-outlined text-sm">check_circle</span>
                  <span>Complete Consultation & Prescribe</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Right 1 Col: Past Medical History Timeline */}
        <div className="space-y-6">
          <div className="bg-white border border-[#D9E3EE] rounded-xl p-5 shadow-[0_2px_8px_rgba(11,42,74,0.06)] space-y-4">
            <h3 className="text-xs font-extrabold text-[#102A43] uppercase tracking-wider flex items-center gap-2 border-b border-[#D9E3EE] pb-2">
              <span className="material-symbols-outlined text-[#0B2A4A] text-base">history</span>
              Verified Clinician Encounters ({pastEncounters.length})
            </h3>

            {pastEncounters.length === 0 ? (
              <p className="text-xs text-[#52667A]">No prior consultation history for this patient.</p>
            ) : (
              <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1">
                {pastEncounters.map((enc) => (
                  <div key={enc.id} className="p-3 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg text-xs space-y-1">
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-[#102A43]">{enc.assessment || 'Clinical Consultation'}</span>
                      <span className="text-[10px] text-[#52667A]">
                        {new Date(enc.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#0B2A4A] font-semibold">Chief Complaint: {enc.chief_complaint}</p>
                    {enc.treatment_plan && (
                      <p className="text-[11px] text-[#52667A] line-clamp-3 mt-1 leading-relaxed">
                        Plan: {enc.treatment_plan}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Patient Documents & Diagnostic Scans */}
          <div className="bg-white border border-[#D9E3EE] rounded-xl p-5 shadow-[0_2px_8px_rgba(11,42,74,0.06)] space-y-4">
            <div className="flex justify-between items-center border-b border-[#D9E3EE] pb-2">
              <h3 className="text-xs font-extrabold text-[#102A43] uppercase tracking-wider flex items-center gap-2">
                <span className="material-symbols-outlined text-[#0B2A4A] text-base">folder</span>
                Diagnostic Scans & Files ({patientDocs.length})
              </h3>
              <button
                type="button"
                onClick={handleRequestConsent}
                className="text-[11px] text-[#0B2A4A] font-bold hover:underline flex items-center gap-1 cursor-pointer"
              >
                <span className="material-symbols-outlined text-xs">vpn_key</span>
                Request Consent
              </button>
            </div>

            {consentRequestedNotice && (
              <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-800 flex items-center gap-1.5">
                <span className="material-symbols-outlined text-sm">check</span>
                <span>{consentRequestedNotice}</span>
              </div>
            )}

            {patientDocs.length === 0 ? (
              <p className="text-xs text-[#52667A]">No diagnostic documents uploaded for this patient.</p>
            ) : (
              <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                {patientDocs.map((doc) => (
                  <div
                    key={doc.id}
                    className="p-3 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg text-xs flex justify-between items-center"
                  >
                    <div className="truncate max-w-[170px]">
                      <h4 className="font-bold text-[#102A43] truncate" title={doc.file_name}>
                        {doc.file_name}
                      </h4>
                      <p className="text-[10px] text-[#52667A]">{doc.document_type.replace('_', ' ')}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDownloadDoc(doc)}
                      className="px-2 py-1 bg-[#EEF4FA] hover:bg-[#D9E3EE] text-[#0B2A4A] font-bold text-[11px] rounded transition-colors flex items-center gap-1 cursor-pointer border border-[#D9E3EE]"
                    >
                      <span className="material-symbols-outlined text-xs">download</span>
                      Download
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
