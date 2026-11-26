import React, { useState, useEffect } from 'react';
import { PatientService } from '../../services/patientService';
import { EncounterService } from '../../services/encounterService';
import { PatientResponse, EncounterResponse } from '../../types';

export const MedicalRecordsPage: React.FC = () => {
  const [patient, setPatient] = useState<PatientResponse | null>(null);
  const [encounters, setEncounters] = useState<EncounterResponse[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState<string>('ALL');
  const [expandedEncounterId, setExpandedEncounterId] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    const fetchRecords = async () => {
      setIsLoading(true);
      setErrorMessage(null);
      try {
        const pat = await PatientService.getMyProfile();
        if (!isMounted) return;
        setPatient(pat);

        const encs = await EncounterService.getPatientEncounters(pat.id);
        if (isMounted) {
          setEncounters(encs);
          if (encs.length > 0) setExpandedEncounterId(encs[0].id);
        }
      } catch (err: any) {
        if (isMounted) {
          setErrorMessage(err.message || 'Failed to load medical records.');
        }
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    fetchRecords();

    return () => {
      isMounted = false;
    };
  }, []);

  const filteredEncounters = encounters.filter((e) => {
    const complaint = e.chief_complaint?.toLowerCase() || '';
    const assessment = e.assessment?.toLowerCase() || '';
    const plan = e.treatment_plan?.toLowerCase() || '';
    const term = searchTerm.toLowerCase();

    return complaint.includes(term) || assessment.includes(term) || plan.includes(term);
  });

  return (
    <div className="space-y-6 antialiased">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-extrabold text-[#102A43]">Medical Records & Clinical History</h1>
        <p className="text-xs text-[#52667A] mt-1">
          Access your verified doctor consultation notes, recorded vital signs, and clinical diagnostic summaries.
        </p>
      </div>

      {/* Error Alert */}
      {errorMessage && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-center gap-2">
          <span className="material-symbols-outlined text-rose-600">error</span>
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Patient Demographic Summary Strip */}
      {patient && (
        <div className="bg-white border border-[#D9E3EE] rounded-xl p-4 shadow-[0_2px_8px_rgba(11,42,74,0.06)] flex flex-wrap justify-between items-center gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#EEF4FA] flex items-center justify-center text-[#0B2A4A] font-bold">
              <span className="material-symbols-outlined">badge</span>
            </div>
            <div>
              <h3 className="font-extrabold text-sm text-[#102A43]">{patient.full_name}</h3>
              <p className="text-[11px] text-[#52667A]">MRN-{patient.id.slice(0, 8).toUpperCase()} • Blood Group: {patient.blood_group || 'O+'}</p>
            </div>
          </div>

          <div className="flex gap-2">
            <span className="px-2.5 py-1 bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold rounded-lg">
              {encounters.length} Verified Encounters
            </span>
          </div>
        </div>
      )}

      {/* Controls */}
      <div className="bg-white p-4 rounded-xl border border-[#D9E3EE] shadow-[0_2px_8px_rgba(11,42,74,0.06)] flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-[#718096] text-sm">
            search
          </span>
          <input
            type="text"
            placeholder="Search consultation notes, assessment, or plan..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full h-10 pl-9 pr-3 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg text-xs text-[#102A43] focus:ring-1 focus:ring-[#0B2A4A]"
          />
        </div>
        <div className="flex gap-2">
          {['ALL', 'VERIFIED_ENCOUNTERS', 'SELF_REPORTED'].map((type) => (
            <button
              key={type}
              onClick={() => setFilterType(type)}
              className={`px-3 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                filterType === type
                  ? 'bg-[#0B2A4A] text-white shadow-xs'
                  : 'bg-[#EEF4FA] text-[#52667A] hover:bg-[#D9E3EE]'
              }`}
            >
              {type === 'ALL' ? 'All History' : type === 'VERIFIED_ENCOUNTERS' ? 'Clinician Notes' : 'Self-Reported'}
            </button>
          ))}
        </div>
      </div>

      {/* Loading Screen */}
      {isLoading && (
        <div className="bg-white border border-[#D9E3EE] rounded-xl p-12 text-center space-y-3 shadow-xs">
          <div className="w-8 h-8 border-3 border-[#0B2A4A] border-t-transparent rounded-full animate-spin mx-auto"></div>
          <p className="text-xs font-bold text-[#52667A]">Loading clinical records from database...</p>
        </div>
      )}

      {/* Self Reported History Section (if selected) */}
      {!isLoading && (filterType === 'ALL' || filterType === 'SELF_REPORTED') && patient?.reported_histories && patient.reported_histories.length > 0 && (
        <div className="bg-white border border-[#D9E3EE] rounded-xl p-5 shadow-[0_2px_8px_rgba(11,42,74,0.06)] space-y-3">
          <h3 className="text-xs font-extrabold text-[#102A43] uppercase tracking-wider flex items-center gap-2 border-b border-[#D9E3EE] pb-2">
            <span className="material-symbols-outlined text-amber-700 text-base">assignment</span>
            Patient Self-Reported History (Unverified)
          </h3>
          <div className="space-y-2">
            {patient.reported_histories.map((h) => (
              <div key={h.id} className="p-3 bg-amber-50/60 border border-amber-200 rounded-lg text-xs flex justify-between items-center">
                <div>
                  <span className="font-bold text-amber-950">{h.reported_condition || 'Reported Condition'}</span>
                  {h.reported_allergies && <p className="text-[11px] text-amber-900 mt-0.5">Allergies: {h.reported_allergies}</p>}
                  {h.reported_medications && <p className="text-[11px] text-amber-900 mt-0.5">Medications: {h.reported_medications}</p>}
                </div>
                <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-amber-100 text-amber-900">
                  {h.is_verified ? 'Doctor Verified' : 'Self-Reported'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Clinician Encounter Timeline List */}
      {!isLoading && (filterType === 'ALL' || filterType === 'VERIFIED_ENCOUNTERS') && (
        <div className="space-y-4">
          <h3 className="text-xs font-extrabold text-[#102A43] uppercase tracking-wider flex items-center gap-2">
            <span className="material-symbols-outlined text-[#0B2A4A] text-base">clinical_notes</span>
            Verified Clinician Encounters
          </h3>

          {filteredEncounters.length === 0 ? (
            <div className="bg-white border border-[#D9E3EE] rounded-xl p-8 text-center text-xs text-[#52667A] shadow-[0_2px_8px_rgba(11,42,74,0.06)]">
              No clinical encounters recorded yet.
            </div>
          ) : (
            filteredEncounters.map((enc) => {
              const isExpanded = expandedEncounterId === enc.id;
              const encDate = new Date(enc.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });

              return (
                <div
                  key={enc.id}
                  className="bg-white border border-[#D9E3EE] rounded-xl overflow-hidden shadow-[0_2px_8px_rgba(11,42,74,0.06)] transition-shadow"
                >
                  {/* Header Strip */}
                  <div
                    onClick={() => setExpandedEncounterId(isExpanded ? null : enc.id)}
                    className="p-5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 cursor-pointer hover:bg-[#EEF4FA]/50 transition-colors"
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-xl bg-[#EEF4FA] text-[#0B2A4A] flex items-center justify-center flex-shrink-0">
                        <span className="material-symbols-outlined text-xl">stethoscope</span>
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-extrabold text-sm text-[#102A43]">{enc.assessment || 'Clinical Consultation'}</h3>
                          <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-[#EEF4FA] text-[#0B2A4A] border border-[#D9E3EE]">
                            {encDate}
                          </span>
                        </div>
                        <p className="text-xs text-[#52667A] mt-0.5">Chief Complaint: {enc.chief_complaint}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="text-xs text-[#0B2A4A] font-bold hidden sm:inline">
                        {isExpanded ? 'Hide Details' : 'View Full Summary'}
                      </span>
                      <span className="material-symbols-outlined text-[#52667A]">
                        {isExpanded ? 'expand_less' : 'expand_more'}
                      </span>
                    </div>
                  </div>

                  {/* Expanded Details Body */}
                  {isExpanded && (
                    <div className="p-5 pt-0 border-t border-[#D9E3EE] bg-white space-y-4">
                      {/* Vitals */}
                      {enc.vitals && Object.keys(enc.vitals).length > 0 && (
                        <div className="pt-4">
                          <h4 className="text-xs font-extrabold text-[#102A43] uppercase tracking-wider mb-2">Vitals Recorded</h4>
                          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                            {Object.entries(enc.vitals).map(([key, val]) => (
                              <div key={key} className="p-2.5 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg text-xs">
                                <span className="text-[#52667A] block text-[10px] uppercase font-semibold">{key.replace('_', ' ')}</span>
                                <span className="font-bold text-[#102A43]">{String(val)}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Observations */}
                      {enc.observations && (
                        <div>
                          <h4 className="text-xs font-extrabold text-[#102A43] uppercase tracking-wider mb-1">Clinical Observations</h4>
                          <p className="text-xs text-[#52667A] leading-relaxed bg-[#F8FAFC] p-3 rounded-lg border border-[#D9E3EE]">
                            {enc.observations}
                          </p>
                        </div>
                      )}

                      {/* Treatment Plan */}
                      {enc.treatment_plan && (
                        <div>
                          <h4 className="text-xs font-extrabold text-[#102A43] uppercase tracking-wider mb-1">Treatment Plan & Rx</h4>
                          <p className="text-xs text-[#52667A] leading-relaxed bg-[#EEF4FA] p-3 rounded-lg border border-[#D9E3EE]">
                            {enc.treatment_plan}
                          </p>
                        </div>
                      )}

                      {/* Follow-up notes */}
                      {enc.followup_notes && (
                        <div className="text-xs text-[#52667A]">
                          <span className="font-bold text-[#102A43]">Follow-up: </span> {enc.followup_notes}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};
