import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { DoctorService } from '../../services/doctorService';
import { QueueService } from '../../services/queueService';
import { PatientService } from '../../services/patientService';
import { AppointmentService } from '../../services/appointmentService';
import { AuthService } from '../../services/authService';
import { websocketService, QueueEventPayload } from '../../services/websocketService';
import { DoctorResponse, LiveQueueSummary, PatientResponse, AppointmentResponse, QueueEntryResponse } from '../../types';

export const DoctorQueuePage: React.FC = () => {
  const navigate = useNavigate();
  const currentUser = AuthService.getCurrentUser();

  const [doctor, setDoctor] = useState<DoctorResponse | null>(null);
  const [liveQueue, setLiveQueue] = useState<LiveQueueSummary | null>(null);
  const [patientsMap, setPatientsMap] = useState<Record<string, PatientResponse>>({});
  const [appointmentsMap, setAppointmentsMap] = useState<Record<string, AppointmentResponse>>({});
  const [expandedRowId, setExpandedRowId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<'LIVE' | 'CONNECTING' | 'OFFLINE'>('CONNECTING');

  const fetchLiveQueueData = async (clinicId: string, doctorId: string) => {
    try {
      const summary = await QueueService.getLiveQueue(clinicId, doctorId);
      setLiveQueue(summary);
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to fetch doctor queue state.');
    }
  };

  useEffect(() => {
    let isMounted = true;

    const initialize = async () => {
      setIsLoading(true);
      setErrorMessage(null);
      try {
        const [docs, patientsList, apts] = await Promise.all([
          DoctorService.listDoctors(),
          PatientService.listPatients().catch(() => []),
          AppointmentService.getMyAppointments().catch(() => []),
        ]);

        if (!isMounted) return;

        const pMap: Record<string, PatientResponse> = {};
        patientsList.forEach((p) => {
          pMap[p.id] = p;
        });
        setPatientsMap(pMap);

        const aMap: Record<string, AppointmentResponse> = {};
        apts.forEach((a) => {
          aMap[a.id] = a;
        });
        setAppointmentsMap(aMap);

        // Match logged in doctor by user_id or pick first
        const activeDoc = (currentUser ? docs.find((d) => d.user_id === currentUser.id) : null) || docs[0];

        if (activeDoc) {
          setDoctor(activeDoc);
          const summary = await QueueService.getLiveQueue(activeDoc.clinic_id, activeDoc.id);
          if (isMounted) {
            setLiveQueue(summary);
            websocketService.connect(activeDoc.clinic_id, activeDoc.id);
            setConnectionStatus('LIVE');
          }
        }
      } catch (err: any) {
        if (isMounted) {
          setErrorMessage(err.message || 'Failed to initialize doctor live queue.');
          setConnectionStatus('OFFLINE');
        }
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    initialize();

    const unsubscribe = websocketService.subscribe((event: QueueEventPayload) => {
      if (doctor) {
        fetchLiveQueueData(doctor.clinic_id, doctor.id);
      }
    });

    return () => {
      isMounted = false;
      unsubscribe();
      websocketService.disconnect();
    };
  }, []);

  const handleCallNext = async () => {
    if (!doctor) return;
    setActionLoadingId('CALL_NEXT');
    try {
      await QueueService.callNextPatient({
        clinic_id: doctor.clinic_id,
        department_id: doctor.department_id,
        doctor_id: doctor.id,
      });
      await fetchLiveQueueData(doctor.clinic_id, doctor.id);
    } catch (err: any) {
      alert(err.message || 'No more waiting patients.');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleStartVisit = async (entryId: string, patientId: string) => {
    if (!doctor) return;
    setActionLoadingId(entryId);
    try {
      await QueueService.startConsultation(entryId);
      await fetchLiveQueueData(doctor.clinic_id, doctor.id);
      navigate(`/doctor/consultation?entryId=${entryId}&patientId=${patientId}`);
    } catch (err: any) {
      alert(err.message || 'Failed to start visit.');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleCompleteVisit = async (entryId: string) => {
    if (!doctor) return;
    setActionLoadingId(entryId);
    try {
      await QueueService.completeConsultation(entryId);
      await fetchLiveQueueData(doctor.clinic_id, doctor.id);
    } catch (err: any) {
      alert(err.message || 'Failed to complete visit.');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleSkip = async (entryId: string) => {
    if (!doctor) return;
    setActionLoadingId(entryId);
    try {
      await QueueService.skipPatient(entryId);
      await fetchLiveQueueData(doctor.clinic_id, doctor.id);
    } catch (err: any) {
      alert(err.message || 'Failed to skip patient.');
    } finally {
      setActionLoadingId(null);
    }
  };

  const entries = liveQueue?.entries || [];
  const waitingCount = liveQueue?.total_waiting || 0;
  const currentCalled = liveQueue?.currently_called;
  const currentConsulting = liveQueue?.currently_in_consultation;

  return (
    <div className="space-y-6 antialiased">
      {/* Header Banner */}
      <div className="bg-[#0B2A4A] text-white rounded-xl p-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 shadow-[0_2px_12px_rgba(11,42,74,0.1)]">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="bg-white/15 text-white px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider border border-white/20">
              Exam Room Queue & Clinical Dispatch
            </span>
            <span className="flex items-center gap-1 text-[11px] font-semibold text-emerald-400 bg-emerald-950/40 px-2 py-0.5 rounded-full border border-emerald-500/30">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
              {connectionStatus === 'LIVE' ? 'Real-time Sync' : 'Connecting...'}
            </span>
          </div>
          <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">
            Dr. {doctor?.full_name || 'Physician'} — Live Consultation Queue
          </h1>
          <p className="text-xs text-white/80 mt-1">
            Specialization: {doctor?.specialization || 'General Medicine'} | License: {doctor?.license_number || 'MED-001'}
          </p>
        </div>

        {/* Doctor Calling Control */}
        <div className="flex gap-2">
          <button
            onClick={handleCallNext}
            disabled={actionLoadingId === 'CALL_NEXT' || waitingCount === 0}
            className="px-5 py-2.5 bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs rounded-lg transition-colors shadow-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <span className="material-symbols-outlined text-sm">campaign</span>
            {actionLoadingId === 'CALL_NEXT' ? 'Calling...' : `Call Next Patient (${waitingCount} Waiting)`}
          </button>
        </div>
      </div>

      {/* Error Alert */}
      {errorMessage && (
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 text-xs text-rose-800 flex items-center gap-2">
          <span className="material-symbols-outlined text-rose-600">error</span>
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Hero Cards: Current Patient in Consultation & Called Patient */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Active Consultation Hero Card */}
        <div className="bg-white border border-[#D9E3EE] rounded-xl p-5 shadow-[0_2px_8px_rgba(11,42,74,0.06)] flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-[#D9E3EE] pb-2 mb-3">
              <span className="text-[11px] font-bold text-[#52667A] uppercase tracking-wider flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-sky-600 animate-pulse"></span>
                In Consultation Room
              </span>
              <span className="text-[11px] font-mono text-[#52667A]">Active Exam</span>
            </div>

            {currentConsulting ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-extrabold text-base text-[#102A43]">
                      {patientsMap[currentConsulting.patient_id]?.full_name || 'Patient'}
                    </h3>
                    <p className="text-xs text-[#52667A]">
                      Mobile: {patientsMap[currentConsulting.patient_id]?.phone || 'On file'}
                    </p>
                  </div>
                  <span className="text-2xl font-black bg-sky-50 text-sky-900 border border-sky-200 px-3 py-1 rounded-lg">
                    #{currentConsulting.token_number}
                  </span>
                </div>
                <div className="pt-2 flex gap-2">
                  <button
                    onClick={() => navigate(`/doctor/consultation?entryId=${currentConsulting.id}&patientId=${currentConsulting.patient_id}`)}
                    className="flex-1 py-2 bg-[#0B2A4A] text-white font-bold text-xs rounded-lg hover:bg-[#123B63] transition-colors shadow-xs flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-sm">clinical_notes</span>
                    Open SOAP Workspace
                  </button>
                  <button
                    onClick={() => handleCompleteVisit(currentConsulting.id)}
                    className="px-3 py-2 bg-emerald-600 text-white font-bold text-xs rounded-lg hover:bg-emerald-700 transition-colors cursor-pointer"
                  >
                    Complete
                  </button>
                </div>
              </div>
            ) : (
              <p className="text-xs text-[#52667A] py-4 text-center">No patient currently in consultation.</p>
            )}
          </div>
        </div>

        {/* Called Patient Hero Card */}
        <div className="bg-white border border-[#D9E3EE] rounded-xl p-5 shadow-[0_2px_8px_rgba(11,42,74,0.06)] flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-[#D9E3EE] pb-2 mb-3">
              <span className="text-[11px] font-bold text-[#52667A] uppercase tracking-wider flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse"></span>
                Currently Called Patient
              </span>
              <span className="text-[11px] font-mono text-[#52667A]">Awaiting Arrival</span>
            </div>

            {currentCalled ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-extrabold text-base text-[#102A43]">
                      {patientsMap[currentCalled.patient_id]?.full_name || 'Patient'}
                    </h3>
                    <p className="text-xs text-[#52667A]">
                      Mobile: {patientsMap[currentCalled.patient_id]?.phone || 'On file'}
                    </p>
                  </div>
                  <span className="text-2xl font-black bg-amber-50 text-amber-900 border border-amber-200 px-3 py-1 rounded-lg">
                    #{currentCalled.token_number}
                  </span>
                </div>
                <div className="pt-2 flex gap-2">
                  <button
                    onClick={() => handleStartVisit(currentCalled.id, currentCalled.patient_id)}
                    className="flex-1 py-2 bg-[#0B2A4A] text-white font-bold text-xs rounded-lg hover:bg-[#123B63] transition-colors shadow-xs flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-sm">stethoscope</span>
                    Start Consultation
                  </button>
                  <button
                    onClick={() => handleSkip(currentCalled.id)}
                    className="px-3 py-2 bg-rose-50 text-rose-700 font-bold text-xs rounded-lg hover:bg-rose-100 transition-colors border border-rose-200 cursor-pointer"
                  >
                    Skip
                  </button>
                </div>
              </div>
            ) : (
              <p className="text-xs text-[#52667A] py-4 text-center">No token currently called.</p>
            )}
          </div>
        </div>
      </div>

      {/* Compact Doctor Queue Table with Expandable Accordion */}
      <div className="bg-white border border-[#D9E3EE] rounded-xl overflow-hidden shadow-[0_2px_8px_rgba(11,42,74,0.06)]">
        <div className="p-4 border-b border-[#D9E3EE] flex justify-between items-center bg-[#F8FAFC]">
          <h2 className="font-bold text-sm text-[#102A43] flex items-center gap-2">
            <span className="material-symbols-outlined text-[#0B2A4A] text-base">format_list_numbered</span>
            Queue Patients ({entries.length})
          </h2>
          <span className="text-xs text-[#52667A]">Click any row for operational details & clinical actions</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-[#EEF4FA] text-[#102A43] uppercase text-[10px] font-extrabold border-b border-[#D9E3EE]">
              <tr>
                <th className="px-5 py-3.5">Patient</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5">Doctor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D9E3EE]">
              {isLoading ? (
                <tr>
                  <td colSpan={3} className="px-5 py-8 text-center text-xs text-[#52667A]">
                    Loading doctor queue...
                  </td>
                </tr>
              ) : entries.length === 0 ? (
                <tr>
                  <td colSpan={3} className="px-5 py-8 text-center text-xs text-[#52667A]">
                    No patients currently queued for Dr. {doctor?.full_name}.
                  </td>
                </tr>
              ) : (
                entries.map((entry) => {
                  const pat = patientsMap[entry.patient_id];
                  const apt = entry.appointment_id ? appointmentsMap[entry.appointment_id] : null;
                  const patientName = pat?.full_name || 'Patient';
                  const patientPhone = pat?.phone || 'On file';
                  const isExpanded = expandedRowId === entry.id;

                  let timeStr = 'Today';
                  try {
                    timeStr = new Date(entry.checkin_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                  } catch {
                    timeStr = 'Today';
                  }

                  return (
                    <React.Fragment key={entry.id}>
                      {/* Compact Collapsed Row: Patient Name | Status | Doctor Name */}
                      <tr
                        onClick={() => setExpandedRowId(isExpanded ? null : entry.id)}
                        className={`cursor-pointer transition-colors ${
                          isExpanded ? 'bg-[#EEF4FA]/60 font-semibold' : 'hover:bg-[#F8FAFC]'
                        }`}
                      >
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-2">
                            <span className="material-symbols-outlined text-sm text-[#0B2A4A]">
                              {isExpanded ? 'expand_less' : 'expand_more'}
                            </span>
                            <span className="font-extrabold text-[#102A43] text-xs">
                              {patientName}
                            </span>
                          </div>
                        </td>

                        <td className="px-5 py-3.5">
                          <span
                            className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase ${
                              entry.status === 'IN_CONSULTATION'
                                ? 'bg-sky-50 text-sky-900 border border-sky-200'
                                : entry.status === 'CALLED'
                                ? 'bg-amber-50 text-amber-900 border border-amber-200'
                                : entry.status === 'COMPLETED'
                                ? 'bg-emerald-50 text-emerald-900 border border-emerald-200'
                                : entry.status === 'SKIPPED'
                                ? 'bg-rose-50 text-rose-800 border border-rose-200'
                                : 'bg-slate-100 text-slate-800 border border-slate-200'
                            }`}
                          >
                            {entry.status}
                          </span>
                        </td>

                        <td className="px-5 py-3.5 text-[#0B2A4A] font-bold">
                          Dr. {doctor?.full_name || 'Physician'}
                        </td>
                      </tr>

                      {/* Expanded Accordion Row */}
                      {isExpanded && (
                        <tr className="bg-[#F8FAFC]">
                          <td colSpan={3} className="px-6 py-5 border-b border-[#D9E3EE]">
                            <div className="bg-white p-5 rounded-xl border border-[#D9E3EE] shadow-xs space-y-4">
                              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 border-b border-[#D9E3EE] pb-4">
                                <div>
                                  <div className="text-[10px] font-extrabold text-[#52667A] uppercase">Patient</div>
                                  <div className="text-xs font-black text-[#102A43] mt-0.5">{patientName}</div>
                                  <div className="text-[11px] text-[#52667A] mt-0.5">Mobile: {patientPhone}</div>
                                </div>

                                <div>
                                  <div className="text-[10px] font-extrabold text-[#52667A] uppercase">Doctor</div>
                                  <div className="text-xs font-black text-[#0B2A4A] mt-0.5">Dr. {doctor?.full_name}</div>
                                  <div className="text-[11px] text-[#52667A] mt-0.5">{doctor?.specialization}</div>
                                </div>

                                <div>
                                  <div className="text-[10px] font-extrabold text-[#52667A] uppercase">Token & Status</div>
                                  <div className="text-sm font-black text-emerald-800 mt-0.5">Token #{entry.token_number}</div>
                                  <div className="text-[11px] text-[#52667A] mt-0.5">Arrival: {timeStr} • Priority: {entry.priority}</div>
                                </div>
                              </div>

                              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                                <div>
                                  <div className="text-[10px] font-extrabold text-[#52667A] uppercase">Chief Concern</div>
                                  <div className="text-[#102A43] font-semibold mt-1">
                                    {apt?.reason || 'Walk-in Consultation'}
                                  </div>
                                </div>

                                <div>
                                  <div className="text-[10px] font-extrabold text-[#52667A] uppercase">Clinical Notes</div>
                                  <div className="text-[#52667A] mt-1">
                                    Patient queued for diagnostic review. Medical record history available during consultation.
                                  </div>
                                </div>
                              </div>

                              {/* Doctor Actions */}
                              <div className="pt-3 border-t border-[#D9E3EE] flex justify-end items-center gap-3">
                                {entry.status === 'WAITING' && (
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleStartVisit(entry.id, entry.patient_id);
                                    }}
                                    disabled={actionLoadingId === entry.id}
                                    className="px-4 py-2 bg-[#0B2A4A] text-white font-bold text-xs rounded-lg hover:bg-[#123B63] transition-colors shadow-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                                  >
                                    <span className="material-symbols-outlined text-sm">stethoscope</span>
                                    {actionLoadingId === entry.id ? 'Starting...' : 'Start Consultation'}
                                  </button>
                                )}

                                {entry.status === 'CALLED' && (
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleStartVisit(entry.id, entry.patient_id);
                                    }}
                                    disabled={actionLoadingId === entry.id}
                                    className="px-4 py-2 bg-[#0B2A4A] text-white font-bold text-xs rounded-lg hover:bg-[#123B63] transition-colors shadow-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                                  >
                                    <span className="material-symbols-outlined text-sm">stethoscope</span>
                                    {actionLoadingId === entry.id ? 'Starting...' : 'Start Consultation'}
                                  </button>
                                )}

                                {entry.status === 'IN_CONSULTATION' && (
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      navigate(`/doctor/consultation?entryId=${entry.id}&patientId=${entry.patient_id}`);
                                    }}
                                    className="px-4 py-2 bg-sky-700 text-white font-bold text-xs rounded-lg hover:bg-sky-800 transition-colors shadow-xs flex items-center gap-1.5 cursor-pointer"
                                  >
                                    <span className="material-symbols-outlined text-sm">clinical_notes</span>
                                    Continue Consultation
                                  </button>
                                )}

                                {(entry.status === 'WAITING' || entry.status === 'CALLED') && (
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleSkip(entry.id);
                                    }}
                                    disabled={actionLoadingId === entry.id}
                                    className="px-4 py-2 bg-rose-50 text-rose-700 font-bold text-xs rounded-lg hover:bg-rose-100 transition-colors border border-rose-200 flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                                  >
                                    <span className="material-symbols-outlined text-sm">skip_next</span>
                                    Skip
                                  </button>
                                )}

                                {entry.status === 'COMPLETED' && (
                                  <span className="text-xs font-bold text-emerald-800 flex items-center gap-1">
                                    <span className="material-symbols-outlined text-sm">check_circle</span>
                                    Completed
                                  </span>
                                )}
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
