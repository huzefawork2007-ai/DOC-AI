import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { DoctorService } from '../../services/doctorService';
import { QueueService } from '../../services/queueService';
import { AuthService } from '../../services/authService';
import { PatientService } from '../../services/patientService';
import { DoctorResponse, LiveQueueSummary, QueueEntryResponse, PatientResponse } from '../../types';

export const DoctorDashboard: React.FC = () => {
  const navigate = useNavigate();
  const currentUser = AuthService.getCurrentUser();

  const [doctor, setDoctor] = useState<DoctorResponse | null>(null);
  const [liveQueue, setLiveQueue] = useState<LiveQueueSummary | null>(null);
  const [patientsMap, setPatientsMap] = useState<Record<string, PatientResponse>>({});
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [actionLoading, setActionLoading] = useState<boolean>(false);

  const fetchDoctorAndQueue = async () => {
    setIsLoading(true);
    try {
      const [docs, patientsList] = await Promise.all([
        DoctorService.listDoctors(),
        PatientService.listPatients().catch(() => []),
      ]);

      const pMap: Record<string, PatientResponse> = {};
      patientsList.forEach((p) => {
        pMap[p.id] = p;
      });
      setPatientsMap(pMap);

      const activeDoc = (currentUser ? docs.find((d) => d.user_id === currentUser.id) : null) || docs[0];

      if (activeDoc) {
        setDoctor(activeDoc);
        const summary = await QueueService.getLiveQueue(activeDoc.clinic_id, activeDoc.id);
        setLiveQueue(summary);
      }
    } catch {
      // Best effort load
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchDoctorAndQueue();
  }, []);

  const entries = liveQueue?.entries || [];
  const activeConsultation = entries.find((q) => q.status === 'IN_CONSULTATION');
  const waitingPatients = entries.filter((q) => q.status === 'WAITING' || q.status === 'CALLED' || q.status === 'REINSERTED');
  const completedToday = entries.filter((q) => q.status === 'COMPLETED').length;

  const handleCallNext = async () => {
    if (!doctor) return;
    setActionLoading(true);
    try {
      await QueueService.callNextPatient({
        clinic_id: doctor.clinic_id,
        department_id: doctor.department_id,
        doctor_id: doctor.id,
      });
      await fetchDoctorAndQueue();
    } catch (err: any) {
      alert(err.message || 'No more patients waiting in your queue.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleStartConsultation = (entry: QueueEntryResponse) => {
    navigate(`/doctor/consultation?entryId=${entry.id}&patientId=${entry.patient_id}`);
  };

  return (
    <div className="space-y-6 antialiased">
      {/* Welcome Banner */}
      <div className="bg-[#0B2A4A] text-white rounded-xl p-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 shadow-[0_2px_12px_rgba(11,42,74,0.1)]">
        <div>
          <span className="bg-white/15 text-white px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider mb-2 inline-block border border-white/20">
            Doctor Clinical Portal
          </span>
          <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">
            Welcome back, {doctor?.full_name || currentUser?.email || 'Doctor'}
          </h1>
          <p className="text-xs text-white/80 mt-1">
            Specialization: {doctor?.specialization || 'General Practice'} | Lic: {doctor?.license_number || 'LIC-CAREPOINT'}
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={handleCallNext}
            disabled={actionLoading || !doctor}
            className="px-4 py-2 bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs rounded-lg transition-colors flex items-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-60"
          >
            <span className="material-symbols-outlined text-sm">campaign</span>
            {actionLoading ? 'Calling...' : 'Call Next Patient'}
          </button>
          <Link
            to="/doctor/consultation"
            className="px-4 py-2 bg-white text-[#0B2A4A] font-extrabold text-xs rounded-lg hover:bg-[#EEF4FA] transition-colors flex items-center gap-1.5 shadow-xs"
          >
            <span className="material-symbols-outlined text-sm">stethoscope</span>
            Consultation Workspace
          </Link>
        </div>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="stat-card">
          <div className="stat-label">Waiting in Queue</div>
          <div className="stat-value text-amber-700">{liveQueue?.total_waiting || 0}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Consultations Done</div>
          <div className="stat-value text-[#15803D]">{completedToday}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Est. Wait Time</div>
          <div className="stat-value">{Math.round(liveQueue?.average_wait_minutes || 0)} mins</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Total Tokens Today</div>
          <div className="stat-value text-[#0B2A4A]">{entries.length}</div>
        </div>
      </div>

      {/* Active Consultation & Next In Line */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Active Consultation Card */}
        <div className="bg-white border border-[#D9E3EE] rounded-xl p-6 flex flex-col justify-between shadow-[0_2px_8px_rgba(11,42,74,0.06)]">
          <div>
            <div className="flex justify-between items-center mb-4 border-b border-[#D9E3EE] pb-3">
              <h2 className="font-bold text-sm text-[#102A43] flex items-center gap-2">
                <span className="material-symbols-outlined text-[#0B2A4A] text-lg">stethoscope</span>
                Current In-Consultation Patient
              </h2>
              {activeConsultation ? (
                <span className="status-consulting">IN PROGRESS</span>
              ) : (
                <span className="status-booked">IDLE</span>
              )}
            </div>

            {activeConsultation ? (
              <div className="space-y-4">
                <div className="flex items-start gap-4">
                  <div className="w-14 h-14 rounded-xl bg-[#EEF4FA] border border-[#D9E3EE] flex items-center justify-center text-[#0B2A4A] flex-shrink-0">
                    <span className="material-symbols-outlined text-2xl">person</span>
                  </div>
                  <div>
                    <h3 className="font-bold text-sm text-[#102A43]">
                      {patientsMap[activeConsultation.patient_id]?.full_name || 'Active Patient'}
                    </h3>
                    <p className="text-xs text-[#52667A]">
                      Mobile: {patientsMap[activeConsultation.patient_id]?.phone || 'On file'} • Priority: {activeConsultation.priority}
                    </p>
                    <div className="mt-1 flex items-center gap-2">
                      <span className="token-badge">#{activeConsultation.token_number}</span>
                      <span className="text-[11px] text-[#52667A]">
                        Check-in: {new Date(activeConsultation.checkin_at).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-center py-6 space-y-2">
                <p className="text-xs font-bold text-[#102A43]">No patient currently in consultation room.</p>
                <p className="text-[11px] text-[#52667A]">Click "Call Next Patient" to admit the next waiting token.</p>
              </div>
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-[#D9E3EE] flex gap-2">
            {activeConsultation ? (
              <button
                onClick={() => handleStartConsultation(activeConsultation)}
                className="w-full py-2 bg-[#0B2A4A] text-white font-bold text-xs rounded-lg hover:bg-[#123B63] transition-colors flex items-center justify-center gap-1 shadow-xs cursor-pointer"
              >
                <span className="material-symbols-outlined text-sm">edit_note</span>
                Open Consultation Workspace
              </button>
            ) : (
              <button
                onClick={handleCallNext}
                disabled={actionLoading || !doctor}
                className="w-full py-2 bg-[#0B2A4A] text-white font-bold text-xs rounded-lg hover:bg-[#123B63] transition-colors flex items-center justify-center gap-1 shadow-xs cursor-pointer disabled:opacity-60"
              >
                <span className="material-symbols-outlined text-sm">campaign</span>
                Call Next Waiting Patient
              </button>
            )}
          </div>
        </div>

        {/* Up Next in Queue */}
        <div className="bg-white border border-[#D9E3EE] rounded-xl p-6 shadow-[0_2px_8px_rgba(11,42,74,0.06)] flex flex-col justify-between">
          <div>
            <div className="flex justify-between items-center mb-4 border-b border-[#D9E3EE] pb-3">
              <h2 className="font-bold text-sm text-[#102A43] flex items-center gap-2">
                <span className="material-symbols-outlined text-[#0B2A4A] text-lg">queue</span>
                Next Patients in Queue ({waitingPatients.length})
              </h2>
              <Link to="/doctor/queue" className="text-xs text-[#0B2A4A] font-bold hover:underline">
                View Full Queue
              </Link>
            </div>

            {waitingPatients.length === 0 ? (
              <p className="text-xs text-[#52667A] text-center py-6">All caught up! No waiting patients.</p>
            ) : (
              <div className="space-y-3">
                {waitingPatients.slice(0, 3).map((item) => (
                  <div
                    key={item.id}
                    className="p-3 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg flex items-center justify-between text-xs"
                  >
                    <div className="flex items-center gap-3">
                      <span className="token-badge">#{item.token_number}</span>
                      <div>
                        <h4 className="font-bold text-[#102A43]">
                          {patientsMap[item.patient_id]?.full_name || 'Patient'}
                        </h4>
                        <p className="text-[11px] text-[#52667A]">
                          Status: {item.status} | Priority: {item.priority}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleStartConsultation(item)}
                        className="px-2.5 py-1 bg-[#0B2A4A] text-white font-bold text-[11px] rounded hover:bg-[#123B63] transition-colors cursor-pointer"
                      >
                        Admit
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-[#D9E3EE]">
            <Link
              to="/doctor/queue"
              className="w-full py-2 bg-[#EEF4FA] hover:bg-[#D9E3EE] text-[#0B2A4A] font-bold text-xs rounded-lg transition-colors block text-center border border-[#D9E3EE]"
            >
              Manage Live Clinic Queue
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
