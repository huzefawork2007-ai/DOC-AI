import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { DoctorService } from '../../services/doctorService';
import { QueueService } from '../../services/queueService';
import { PatientService } from '../../services/patientService';
import { EncounterService } from '../../services/encounterService';
import { AuthService } from '../../services/authService';
import { PatientResponse, EncounterResponse, DoctorResponse } from '../../types';

export const DoctorPatientsPage: React.FC = () => {
  const navigate = useNavigate();
  const currentUser = AuthService.getCurrentUser();

  const [patients, setPatients] = useState<PatientResponse[]>([]);
  const [selectedPatient, setSelectedPatient] = useState<PatientResponse | null>(null);
  const [selectedPatientEncounters, setSelectedPatientEncounters] = useState<EncounterResponse[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    let isMounted = true;

    const loadPatients = async () => {
      setIsLoading(true);
      try {
        const docs = await DoctorService.listDoctors();
        if (!isMounted) return;
        const activeDoc = (currentUser ? docs.find((d) => d.user_id === currentUser.id) : null) || docs[0];

        if (activeDoc) {
          const queue = await QueueService.getLiveQueue(activeDoc.clinic_id, activeDoc.id);
          const patientPromises = queue.entries.map((e) =>
            PatientService.getPatientById(e.patient_id).catch(() => null)
          );
          const loaded = (await Promise.all(patientPromises)).filter(Boolean) as PatientResponse[];

          // Deduplicate by id
          const uniquePatients = Array.from(new Map(loaded.map((p) => [p.id, p])).values());

          if (isMounted) {
            setPatients(uniquePatients);
            if (uniquePatients.length > 0) {
              setSelectedPatient(uniquePatients[0]);
              const encs = await EncounterService.getPatientEncounters(uniquePatients[0].id).catch(() => []);
              if (isMounted) setSelectedPatientEncounters(encs);
            }
          }
        }
      } catch {
        // Best effort
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    loadPatients();

    return () => {
      isMounted = false;
    };
  }, []);

  const handleSelectPatient = async (p: PatientResponse) => {
    setSelectedPatient(p);
    try {
      const encs = await EncounterService.getPatientEncounters(p.id);
      setSelectedPatientEncounters(encs);
    } catch {
      setSelectedPatientEncounters([]);
    }
  };

  const filteredPatients = patients.filter(
    (p) =>
      p.full_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.phone.includes(searchTerm)
  );

  return (
    <div className="space-y-6 antialiased">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-extrabold text-[#102A43]">Patient Clinical Roster</h1>
        <p className="text-xs text-[#52667A] mt-1">
          Review patient medical histories, clinical summaries, allergy alerts, and diagnostic reports.
        </p>
      </div>

      {/* 2-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Patient List */}
        <div className="space-y-4">
          <div className="relative">
            <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-[#718096] text-sm">
              search
            </span>
            <input
              type="text"
              placeholder="Search by name, ID, phone..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full h-10 pl-9 pr-3 bg-white border border-[#D9E3EE] rounded-lg text-xs text-[#102A43] focus:ring-1 focus:ring-[#0B2A4A]"
            />
          </div>

          <div className="space-y-2 max-h-[600px] overflow-y-auto pr-1">
            {isLoading ? (
              <p className="text-xs text-[#52667A] p-4 text-center">Loading patient roster from queue...</p>
            ) : filteredPatients.length === 0 ? (
              <p className="text-xs text-[#52667A] p-4 text-center">No patients found in active clinic queue.</p>
            ) : (
              filteredPatients.map((p) => {
                const isSelected = selectedPatient?.id === p.id;
                return (
                  <div
                    key={p.id}
                    onClick={() => handleSelectPatient(p)}
                    className={`p-3 rounded-xl border cursor-pointer transition-all ${
                      isSelected
                        ? 'bg-[#EEF4FA] border-[#0B2A4A] shadow-xs'
                        : 'bg-white border-[#D9E3EE] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-lg bg-[#EEF4FA] flex items-center justify-center text-[#0B2A4A] font-bold">
                        <span className="material-symbols-outlined">person</span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex justify-between items-center">
                          <h4 className="font-bold text-xs text-[#102A43] truncate">{p.full_name}</h4>
                          <span className="text-[10px] font-mono text-[#52667A]">MRN-{p.id.slice(0, 6)}</span>
                        </div>
                        <p className="text-[11px] text-[#52667A] mt-0.5">
                          DOB: {p.dob} • {p.gender}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Selected Patient Details & History */}
        <div className="lg:col-span-2 space-y-6">
          {selectedPatient ? (
            <>
              {/* Patient Overview */}
              <div className="bg-white border border-[#D9E3EE] rounded-xl p-5 shadow-[0_2px_8px_rgba(11,42,74,0.06)] space-y-4">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-[#D9E3EE] pb-4">
                  <div className="flex items-center gap-4">
                    <div className="w-14 h-14 rounded-xl bg-[#EEF4FA] border border-[#D9E3EE] flex items-center justify-center text-[#0B2A4A]">
                      <span className="material-symbols-outlined text-3xl">person</span>
                    </div>
                    <div>
                      <h2 className="text-lg font-extrabold text-[#102A43]">{selectedPatient.full_name}</h2>
                      <p className="text-xs text-[#52667A]">
                        {selectedPatient.gender} | DOB: {selectedPatient.dob} | Blood Group: {selectedPatient.blood_group || 'O+'}
                      </p>
                      <p className="text-xs text-[#52667A]">Phone: {selectedPatient.phone}</p>
                    </div>
                  </div>

                  <button
                    onClick={() => navigate(`/doctor/consultation?patientId=${selectedPatient.id}`)}
                    className="px-4 py-2 bg-[#0B2A4A] text-white font-bold text-xs rounded-lg hover:bg-[#123B63] transition-colors shadow-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-sm">stethoscope</span>
                    Start New Visit Note
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div className="p-3 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg">
                    <span className="text-[#52667A] block font-bold mb-1">Self-Reported History:</span>
                    {selectedPatient.reported_histories && selectedPatient.reported_histories.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {selectedPatient.reported_histories.map((a, idx) => (
                          <span key={idx} className="bg-amber-50 text-amber-900 border border-amber-200 px-2 py-0.5 rounded text-[11px] font-bold">
                            {a.reported_condition || a.reported_allergies || 'Reported'}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-[#52667A]">No self-reported conditions.</span>
                    )}
                  </div>

                  <div className="p-3 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg">
                    <span className="text-[#52667A] block font-bold mb-1">Emergency Contact:</span>
                    <span className="font-semibold text-[#102A43]">
                      {selectedPatient.emergency_contact_name ? `${selectedPatient.emergency_contact_name} (${selectedPatient.emergency_contact_phone})` : 'None on file'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Consultation History */}
              <div className="bg-white border border-[#D9E3EE] rounded-xl p-5 shadow-[0_2px_8px_rgba(11,42,74,0.06)] space-y-4">
                <h3 className="text-sm font-bold text-[#102A43] border-b border-[#D9E3EE] pb-2 flex items-center gap-2">
                  <span className="material-symbols-outlined text-[#0B2A4A] text-base">folder_shared</span>
                  Verified Clinician Encounters ({selectedPatientEncounters.length})
                </h3>

                {selectedPatientEncounters.length === 0 ? (
                  <p className="text-xs text-[#52667A] py-4 text-center">No past clinical encounters found for this patient.</p>
                ) : (
                  <div className="space-y-3">
                    {selectedPatientEncounters.map((rec) => (
                      <div key={rec.id} className="p-4 bg-[#F8FAFC] border border-[#D9E3EE] rounded-xl space-y-2">
                        <div className="flex justify-between items-center">
                          <h4 className="font-bold text-xs text-[#102A43]">{rec.assessment || 'Clinical Consultation'}</h4>
                          <span className="text-[10px] bg-[#EEF4FA] text-[#0B2A4A] px-2 py-0.5 rounded-full font-bold border border-[#D9E3EE]">
                            {new Date(rec.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                          </span>
                        </div>
                        <p className="text-xs text-[#52667A] leading-relaxed">
                          <span className="font-semibold text-[#102A43]">Chief Complaint:</span> {rec.chief_complaint}
                        </p>
                        {rec.treatment_plan && (
                          <p className="text-xs text-[#52667A] leading-relaxed">
                            <span className="font-semibold text-[#102A43]">Plan:</span> {rec.treatment_plan}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="bg-white border border-[#D9E3EE] rounded-xl p-8 text-center text-xs text-[#52667A]">
              Select a patient from the roster to view their medical profile.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
