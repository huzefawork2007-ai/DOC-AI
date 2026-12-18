import React, { useState, useEffect, useRef } from 'react';
import { DoctorService } from '../../services/doctorService';
import { AppointmentService } from '../../services/appointmentService';
import { PatientService } from '../../services/patientService';
import { websocketService, QueueEventPayload } from '../../services/websocketService';
import { DoctorResponse, AppointmentResponse, PatientResponse } from '../../types';

export const StaffAppointmentsPage: React.FC = () => {
  const [doctors, setDoctors] = useState<DoctorResponse[]>([]);
  const [patientsMap, setPatientsMap] = useState<Record<string, PatientResponse>>({});
  const getLocalToday = () => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  };

  const [selectedDoctorId, setSelectedDoctorId] = useState<string>('');
  const [selectedDate, setSelectedDate] = useState<string>(getLocalToday);
  const selectedDoctorIdRef = useRef<string>('');
  const selectedDateRef = useRef<string>(selectedDate);
  const [appointments, setAppointments] = useState<AppointmentResponse[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const selectedDoctor = doctors.find((d) => d.id === selectedDoctorId) || doctors[0] || null;

  const loadAppointments = async (docId: string, dateStr: string) => {
    if (!docId) return;
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const data = await AppointmentService.listAppointments(docId, dateStr);
      setAppointments(data);
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to fetch appointments.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    const init = async () => {
      try {
        const [docs, patientsList] = await Promise.all([
          DoctorService.listDoctors(),
          PatientService.listPatients().catch(() => []),
        ]);
        setDoctors(docs);

        const pMap: Record<string, PatientResponse> = {};
        patientsList.forEach((p) => {
          pMap[p.id] = p;
        });
        setPatientsMap(pMap);

        if (docs.length > 0) {
          setSelectedDoctorId(docs[0].id);
          selectedDoctorIdRef.current = docs[0].id;
          await loadAppointments(docs[0].id, selectedDateRef.current);
          websocketService.connect(docs[0].clinic_id, docs[0].id);
        }
      } catch (err: any) {
        setErrorMessage(err.message || 'Failed to load doctor directory.');
      }
    };
    init();

    const unsubscribe = websocketService.subscribe((_event: QueueEventPayload) => {
      if (selectedDoctorIdRef.current) {
        loadAppointments(selectedDoctorIdRef.current, selectedDateRef.current);
      }
    });

    return () => {
      unsubscribe();
    };
  }, []);

  const handleDoctorChange = async (docId: string) => {
    setSelectedDoctorId(docId);
    selectedDoctorIdRef.current = docId;
    const doc = doctors.find((d) => d.id === docId);
    if (doc) {
      websocketService.connect(doc.clinic_id, doc.id);
    }
    await loadAppointments(docId, selectedDateRef.current);
  };

  const handleDateChange = async (dateStr: string) => {
    setSelectedDate(dateStr);
    selectedDateRef.current = dateStr;
    if (selectedDoctorIdRef.current) {
      await loadAppointments(selectedDoctorIdRef.current, dateStr);
    }
  };

  const handleCheckIn = async (apt: AppointmentResponse) => {
    setActionLoadingId(apt.id);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      const res = await AppointmentService.checkInAppointment(apt.id, 'NORMAL');
      setSuccessMessage(`Patient successfully checked in! Token #${res.token_number || res.data?.token_number || ''} issued.`);
      if (selectedDoctor) {
        await loadAppointments(selectedDoctor.id, selectedDate);
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to check in appointment.');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleCancel = async (aptId: string) => {
    if (!confirm('Are you sure you want to cancel this appointment?')) return;
    setActionLoadingId(aptId);
    setErrorMessage(null);
    try {
      await AppointmentService.cancelAppointment(aptId);
      if (selectedDoctor) {
        await loadAppointments(selectedDoctor.id, selectedDate);
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to cancel appointment.');
    } finally {
      setActionLoadingId(null);
    }
  };

  const isEligibleForCheckIn = (status: string) => {
    return ['CONFIRMED', 'BOOKED', 'REQUESTED', 'SCHEDULED'].includes(status);
  };

  const filtered = appointments.filter((a) => {
    if (statusFilter === 'ALL') return true;
    if (statusFilter === 'WAITING_ARRIVAL') return isEligibleForCheckIn(a.status);
    if (statusFilter === 'CHECKED_IN') return ['CHECKED_IN', 'IN_QUEUE', 'WAITING', 'CALLED', 'IN_CONSULTATION'].includes(a.status);
    if (statusFilter === 'COMPLETED') return a.status === 'COMPLETED';
    if (statusFilter === 'CANCELLED') return a.status === 'CANCELLED';
    return a.status === statusFilter;
  });

  return (
    <div className="space-y-6 antialiased">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#102A43]">Clinic Appointments & Arrival Check-in</h1>
          <p className="text-xs text-[#52667A] mt-1">
            Manage scheduled patient appointments, execute official arrival check-ins, and dispatch daily queue tokens in real-time.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-600 animate-pulse"></span>
            Real-time Live Sync
          </span>
        </div>
      </div>

      {/* Success Notification Alert */}
      {successMessage && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 text-xs font-bold text-emerald-900 flex items-center justify-between shadow-xs">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-base">check_circle</span>
            <span>{successMessage}</span>
          </div>
          <button onClick={() => setSuccessMessage(null)} className="text-emerald-700 hover:text-emerald-900 cursor-pointer">
            <span className="material-symbols-outlined text-sm">close</span>
          </button>
        </div>
      )}

      {/* Error Alert */}
      {errorMessage && (
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 text-xs text-rose-800 flex items-center justify-between shadow-xs">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-rose-600">error</span>
            <span>{errorMessage}</span>
          </div>
          <button onClick={() => setErrorMessage(null)} className="text-rose-700 hover:text-rose-900 cursor-pointer">
            <span className="material-symbols-outlined text-sm">close</span>
          </button>
        </div>
      )}

      {/* Filter Bar */}
      <div className="bg-white p-4 rounded-xl border border-[#D9E3EE] shadow-[0_2px_8px_rgba(11,42,74,0.06)] flex flex-col md:flex-row gap-4 justify-between items-stretch md:items-center">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <label className="block text-[11px] font-bold text-[#52667A] mb-1">Doctor Practitioner</label>
            <select
              value={selectedDoctorId}
              onChange={(e) => handleDoctorChange(e.target.value)}
              className="h-10 px-3 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg text-xs font-semibold text-[#102A43] focus:outline-none focus:border-[#0B2A4A]"
            >
              {doctors.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.full_name} ({d.specialization})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-[#52667A] mb-1">Schedule Date</label>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => handleDateChange(e.target.value)}
              className="h-10 px-3 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg text-xs font-semibold text-[#102A43] focus:outline-none focus:border-[#0B2A4A]"
            />
          </div>
        </div>

        <div className="flex gap-2 flex-wrap items-end">
          {[
            { id: 'ALL', label: 'All Appointments' },
            { id: 'WAITING_ARRIVAL', label: 'Waiting for Arrival' },
            { id: 'CHECKED_IN', label: 'Checked In / Queued' },
            { id: 'COMPLETED', label: 'Completed' },
            { id: 'CANCELLED', label: 'Cancelled' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                statusFilter === tab.id
                  ? 'bg-[#0B2A4A] text-white shadow-xs'
                  : 'bg-[#EEF4FA] text-[#52667A] hover:bg-[#D9E3EE]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Appointments Master Table */}
      <div className="bg-white border border-[#D9E3EE] rounded-xl overflow-hidden shadow-[0_2px_8px_rgba(11,42,74,0.06)]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#EEF4FA] text-[#102A43] uppercase text-[10px] font-extrabold border-b border-[#D9E3EE]">
              <tr>
                <th className="px-4 py-3.5">Appointment ID</th>
                <th className="px-4 py-3.5">Patient MRN</th>
                <th className="px-4 py-3.5">Scheduled Slot</th>
                <th className="px-4 py-3.5">Reason for Visit</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-4 py-3.5 text-right">Arrival Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D9E3EE]">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-xs text-[#52667A]">
                    Loading authoritative appointments from PostgreSQL...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-xs text-[#52667A]">
                    No appointments found matching current filter criteria.
                  </td>
                </tr>
              ) : (
                filtered.map((apt) => {
                  let timeDisplay = 'Scheduled';
                  try {
                    const startD = new Date(apt.scheduled_start);
                    const endD = new Date(apt.scheduled_end);
                    timeDisplay = `${startD.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} - ${endD.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
                  } catch {
                    timeDisplay = apt.scheduled_start;
                  }

                  const canCheckIn = isEligibleForCheckIn(apt.status);
                  const isAlreadyCheckedIn = ['CHECKED_IN', 'IN_QUEUE', 'WAITING', 'CALLED', 'IN_CONSULTATION'].includes(apt.status);

                  return (
                    <tr key={apt.id} className="hover:bg-[#F8FAFC] transition-colors">
                      <td className="px-4 py-3.5 font-mono font-bold text-[#0B2A4A]">
                        APT-{apt.id.slice(0, 8).toUpperCase()}
                      </td>
                      <td className="px-4 py-3.5 font-bold text-[#102A43]">
                        {patientsMap[apt.patient_id]?.full_name || 'Patient'}
                      </td>
                      <td className="px-4 py-3.5 font-semibold text-[#102A43]">
                        {timeDisplay}
                      </td>
                      <td className="px-4 py-3.5 text-[#52667A]">
                        {apt.reason || 'General Consultation'}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase ${
                            canCheckIn
                              ? 'bg-amber-50 text-amber-900 border border-amber-200'
                              : isAlreadyCheckedIn
                              ? 'bg-emerald-50 text-emerald-900 border border-emerald-200'
                              : apt.status === 'COMPLETED'
                              ? 'bg-sky-50 text-sky-900 border border-sky-200'
                              : 'bg-rose-50 text-rose-800 border border-rose-200'
                          }`}
                        >
                          {apt.status}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="flex justify-end items-center gap-2">
                          {canCheckIn && (
                            <>
                              <button
                                onClick={() => handleCheckIn(apt)}
                                disabled={actionLoadingId === apt.id}
                                className="px-3.5 py-1.5 bg-[#0B2A4A] text-white font-bold text-xs rounded-lg hover:bg-[#123B63] transition-colors shadow-xs flex items-center gap-1 cursor-pointer disabled:opacity-50"
                              >
                                <span className="material-symbols-outlined text-sm">how_to_reg</span>
                                {actionLoadingId === apt.id ? 'Checking In...' : 'Check In'}
                              </button>
                              <button
                                onClick={() => handleCancel(apt.id)}
                                disabled={actionLoadingId === apt.id}
                                className="px-2.5 py-1.5 bg-rose-50 text-rose-700 font-bold text-xs rounded-lg hover:bg-rose-100 transition-colors border border-rose-200 cursor-pointer disabled:opacity-50"
                              >
                                Cancel
                              </button>
                            </>
                          )}
                          {isAlreadyCheckedIn && (
                            <span className="text-xs font-extrabold text-emerald-700 flex items-center gap-1">
                              <span className="material-symbols-outlined text-sm">check_circle</span>
                              Checked In
                            </span>
                          )}
                          {apt.status === 'COMPLETED' && (
                            <span className="text-xs font-bold text-sky-800 flex items-center gap-1">
                              <span className="material-symbols-outlined text-sm">done_all</span>
                              Completed
                            </span>
                          )}
                          {apt.status === 'CANCELLED' && (
                            <span className="text-xs text-rose-700 font-semibold">Cancelled</span>
                          )}
                        </div>
                      </td>
                    </tr>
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
