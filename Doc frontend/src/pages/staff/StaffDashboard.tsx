import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { DoctorService } from '../../services/doctorService';
import { QueueService } from '../../services/queueService';
import { DoctorResponse, LiveQueueSummary } from '../../types';

export const StaffDashboard: React.FC = () => {
  const [doctors, setDoctors] = useState<DoctorResponse[]>([]);
  const [selectedDoctorId, setSelectedDoctorId] = useState<string>('');
  const [liveQueue, setLiveQueue] = useState<LiveQueueSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const selectedDoctor = doctors.find((d) => d.id === selectedDoctorId) || doctors[0] || null;

  const loadQueue = async (clinicId: string, doctorId: string) => {
    try {
      const q = await QueueService.getLiveQueue(clinicId, doctorId);
      setLiveQueue(q);
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to fetch queue data.');
    }
  };

  useEffect(() => {
    const init = async () => {
      setIsLoading(true);
      setErrorMessage(null);
      try {
        const docs = await DoctorService.listDoctors();
        setDoctors(docs);
        if (docs.length > 0) {
          setSelectedDoctorId(docs[0].id);
          await loadQueue(docs[0].clinic_id, docs[0].id);
        }
      } catch (err: any) {
        setErrorMessage(err.message || 'Failed to load doctors.');
      } finally {
        setIsLoading(false);
      }
    };
    init();
  }, []);

  const handleCallNext = async () => {
    if (!selectedDoctor) return;
    try {
      await QueueService.callNextPatient({
        clinic_id: selectedDoctor.clinic_id,
        department_id: selectedDoctor.department_id,
        doctor_id: selectedDoctor.id,
      });
      await loadQueue(selectedDoctor.clinic_id, selectedDoctor.id);
    } catch (err: any) {
      alert(err.message || 'No waiting patients found.');
    }
  };

  const entries = liveQueue?.entries || [];
  const waitingCount = liveQueue?.total_waiting || 0;
  const inConsultationCount = entries.filter((q) => q.status === 'IN_CONSULTATION').length;
  const totalArrived = entries.length;

  return (
    <div className="space-y-6 antialiased">
      {/* Header Banner */}
      <div className="bg-[#0B2A4A] text-white rounded-xl p-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 shadow-[0_2px_12px_rgba(11,42,74,0.1)]">
        <div>
          <span className="bg-white/15 text-white px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider mb-2 inline-block border border-white/20">
            Reception & Triage Operations
          </span>
          <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">
            Front Desk Operations Console
          </h1>
          <p className="text-xs text-white/80 mt-1">
            Real-time PostgreSQL Queue Dispatch: Arrival Check-in, Walk-in Triage & Live Monitor
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            to="/staff/walk-ins"
            className="px-4 py-2 bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs rounded-lg transition-colors flex items-center gap-1.5 shadow-xs"
          >
            <span className="material-symbols-outlined text-sm">person_add</span>
            Register Walk-in
          </Link>
          <Link
            to="/staff/queue"
            className="px-4 py-2 bg-white text-[#0B2A4A] font-extrabold text-xs rounded-lg hover:bg-[#EEF4FA] transition-colors flex items-center gap-1.5 shadow-xs"
          >
            <span className="material-symbols-outlined text-sm">queue</span>
            Live Queue Console
          </Link>
        </div>
      </div>

      {/* Error Alert */}
      {errorMessage && (
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 text-xs text-rose-800 flex items-center gap-2">
          <span className="material-symbols-outlined text-rose-600">error</span>
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="stat-card">
          <div className="stat-label">Currently Waiting</div>
          <div className="stat-value text-amber-700">{isLoading ? '...' : waitingCount}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">In Consultation Rooms</div>
          <div className="stat-value text-[#0B2A4A]">{isLoading ? '...' : inConsultationCount}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Total Live Tokens</div>
          <div className="stat-value text-indigo-700">{isLoading ? '...' : totalArrived}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Selected Doctor</div>
          <div className="stat-value text-xs font-semibold truncate">{selectedDoctor?.full_name || 'All Providers'}</div>
        </div>
      </div>

      {/* Live Queue Overview Table & Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Live Queue Preview */}
        <div className="lg:col-span-2 bg-white border border-[#D9E3EE] rounded-xl p-6 shadow-[0_2px_8px_rgba(11,42,74,0.06)] space-y-4">
          <div className="flex justify-between items-center border-b border-[#D9E3EE] pb-3">
            <h2 className="font-bold text-sm text-[#102A43] flex items-center gap-2">
              <span className="material-symbols-outlined text-[#0B2A4A] text-lg">queue</span>
              Active Queue Stream ({entries.length})
            </h2>
            <div className="flex gap-2">
              <Link to="/staff/queue" className="text-xs text-[#0B2A4A] font-bold hover:underline py-1.5 flex items-center gap-1">
                Full Queue Console →
              </Link>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#EEF4FA] text-[#102A43] uppercase text-[10px] font-extrabold border-b border-[#D9E3EE]">
                <tr>
                  <th className="px-3 py-2.5">Token #</th>
                  <th className="px-3 py-2.5">Patient ID</th>
                  <th className="px-3 py-2.5">Priority</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5">Check-in Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D9E3EE]">
                {isLoading ? (
                  <tr>
                    <td colSpan={5} className="px-3 py-6 text-center text-xs text-[#52667A]">
                      Loading live queue...
                    </td>
                  </tr>
                ) : entries.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-3 py-6 text-center text-xs text-[#52667A]">
                      No active queue entries.
                    </td>
                  </tr>
                ) : (
                  entries.slice(0, 5).map((item) => (
                    <tr key={item.id} className="hover:bg-[#F8FAFC]">
                      <td className="px-3 py-2.5 font-bold font-mono text-[#0B2A4A]">
                        <span className="token-badge text-xs">#{item.token_number}</span>
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[#102A43]">{item.patient_id.slice(0, 8)}...</td>
                      <td className="px-3 py-2.5 font-semibold text-[#0B2A4A]">{item.priority}</td>
                      <td className="px-3 py-2.5">
                        <span
                          className={
                            item.status === 'IN_CONSULTATION'
                              ? 'status-consulting'
                              : item.status === 'CALLED'
                              ? 'status-waiting'
                              : item.status === 'COMPLETED'
                              ? 'status-completed'
                              : 'status-booked'
                          }
                        >
                          {item.status}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-[#52667A]">
                        {new Date(item.checkin_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right 1 Col: Quick Reception Tasks */}
        <div className="space-y-4">
          <div className="bg-white border border-[#D9E3EE] rounded-xl p-5 shadow-[0_2px_8px_rgba(11,42,74,0.06)] space-y-3">
            <h3 className="font-bold text-sm text-[#102A43] border-b border-[#D9E3EE] pb-2">
              Front Desk Shortcuts
            </h3>
            <div className="space-y-2">
              <Link
                to="/staff/walk-ins"
                className="p-3 bg-[#F8FAFC] border border-[#D9E3EE] hover:border-[#0B2A4A] rounded-xl flex items-center gap-3 transition-colors block"
              >
                <div className="w-8 h-8 rounded-lg bg-[#EEF4FA] text-[#0B2A4A] flex items-center justify-center">
                  <span className="material-symbols-outlined text-base">person_add</span>
                </div>
                <div>
                  <h4 className="font-bold text-xs text-[#102A43]">New Walk-in Patient</h4>
                  <p className="text-[10px] text-[#52667A]">Issue token and triage priority</p>
                </div>
              </Link>

              <Link
                to="/staff/appointments"
                className="p-3 bg-[#F8FAFC] border border-[#D9E3EE] hover:border-[#0B2A4A] rounded-xl flex items-center gap-3 transition-colors block"
              >
                <div className="w-8 h-8 rounded-lg bg-[#EEF4FA] text-[#0B2A4A] flex items-center justify-center">
                  <span className="material-symbols-outlined text-base">calendar_today</span>
                </div>
                <div>
                  <h4 className="font-bold text-xs text-[#102A43]">Today's Appointments</h4>
                  <p className="text-[10px] text-[#52667A]">Check in arrived bookings</p>
                </div>
              </Link>

              <Link
                to="/staff/queue"
                className="p-3 bg-[#F8FAFC] border border-[#D9E3EE] hover:border-[#0B2A4A] rounded-xl flex items-center gap-3 transition-colors block"
              >
                <div className="w-8 h-8 rounded-lg bg-[#EEF4FA] text-[#0B2A4A] flex items-center justify-center">
                  <span className="material-symbols-outlined text-base">queue</span>
                </div>
                <div>
                  <h4 className="font-bold text-xs text-[#102A43]">Live Queue Console</h4>
                  <p className="text-[10px] text-[#52667A]">Dispatch and monitor tokens</p>
                </div>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
