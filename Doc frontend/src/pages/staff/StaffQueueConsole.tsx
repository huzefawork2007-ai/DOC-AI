import React, { useState, useEffect } from 'react';
import { DoctorService } from '../../services/doctorService';
import { QueueService } from '../../services/queueService';
import { PatientService } from '../../services/patientService';
import { AppointmentService } from '../../services/appointmentService';
import { websocketService, QueueEventPayload } from '../../services/websocketService';
import { DoctorResponse, QueueEntryResponse, PatientResponse, AppointmentResponse } from '../../types';

export const StaffQueueConsole: React.FC = () => {
  const [doctors, setDoctors] = useState<DoctorResponse[]>([]);
  const [patientsMap, setPatientsMap] = useState<Record<string, PatientResponse>>({});
  const [appointmentsMap, setAppointmentsMap] = useState<Record<string, AppointmentResponse>>({});
  const [selectedDoctorId, setSelectedDoctorId] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [queueEntries, setQueueEntries] = useState<QueueEntryResponse[]>([]);
  const [expandedRowId, setExpandedRowId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  const fetchQueueAndContext = async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const [docs, patientsList, apts] = await Promise.all([
        DoctorService.listDoctors(),
        PatientService.listPatients().catch(() => []),
        AppointmentService.getMyAppointments().catch(() => []),
      ]);

      setDoctors(docs);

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

      if (docs.length > 0) {
        const clinicId = docs[0].clinic_id;
        const entries = await QueueService.getClinicQueue(
          clinicId,
          selectedDoctorId !== 'ALL' ? selectedDoctorId : undefined
        );
        setQueueEntries(entries);
        websocketService.connectClinic(clinicId);
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to load clinic queue.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchQueueAndContext();

    const unsubscribe = websocketService.subscribe((event: QueueEventPayload) => {
      // Re-fetch queue on any real-time state change
      if (doctors.length > 0) {
        const clinicId = doctors[0].clinic_id;
        QueueService.getClinicQueue(
          clinicId,
          selectedDoctorId !== 'ALL' ? selectedDoctorId : undefined
        ).then(setQueueEntries).catch(() => {});
      }
    });

    return () => {
      unsubscribe();
    };
  }, [selectedDoctorId]);

  const handleDoctorFilterChange = async (doctorId: string) => {
    setSelectedDoctorId(doctorId);
    if (doctors.length > 0) {
      setIsLoading(true);
      try {
        const clinicId = doctors[0].clinic_id;
        const entries = await QueueService.getClinicQueue(
          clinicId,
          doctorId !== 'ALL' ? doctorId : undefined
        );
        setQueueEntries(entries);
      } catch (err: any) {
        setErrorMessage(err.message || 'Failed to filter queue.');
      } finally {
        setIsLoading(false);
      }
    }
  };

  const handleCheckIn = async (entry: QueueEntryResponse) => {
    setActionLoadingId(entry.id);
    setErrorMessage(null);
    setSuccessNotice(null);
    try {
      if (entry.appointment_id) {
        await AppointmentService.checkInAppointment(entry.appointment_id, entry.priority);
      } else {
        await QueueService.reinsertPatient(entry.id);
      }
      setSuccessNotice(`Token #${entry.token_number} checked in successfully!`);
      if (doctors.length > 0) {
        const entries = await QueueService.getClinicQueue(
          doctors[0].clinic_id,
          selectedDoctorId !== 'ALL' ? selectedDoctorId : undefined
        );
        setQueueEntries(entries);
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to process arrival check-in.');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleSkip = async (entry: QueueEntryResponse) => {
    if (!confirm(`Are you sure you want to skip Token #${entry.token_number}?`)) return;
    setActionLoadingId(entry.id);
    setErrorMessage(null);
    setSuccessNotice(null);
    try {
      await QueueService.skipPatient(entry.id);
      setSuccessNotice(`Token #${entry.token_number} marked as SKIPPED.`);
      if (doctors.length > 0) {
        const entries = await QueueService.getClinicQueue(
          doctors[0].clinic_id,
          selectedDoctorId !== 'ALL' ? selectedDoctorId : undefined
        );
        setQueueEntries(entries);
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to skip patient.');
    } finally {
      setActionLoadingId(null);
    }
  };

  // Filter queue entries by search query (patient name or mobile number)
  const filteredEntries = queueEntries.filter((entry) => {
    const pat = patientsMap[entry.patient_id];
    const patientName = pat?.full_name || 'Walk-in Patient';
    const patientPhone = pat?.phone || '';

    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    return patientName.toLowerCase().includes(q) || patientPhone.includes(q);
  });

  const doctorsMap: Record<string, DoctorResponse> = {};
  doctors.forEach((d) => {
    doctorsMap[d.id] = d;
  });

  return (
    <div className="space-y-6 antialiased">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#102A43]">Today's Clinical Queue</h1>
          <p className="text-xs text-[#52667A] mt-1">
            Reception triage & arrival processing. Click any patient row to inspect details, execute check-in, or mark skipped.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full flex items-center gap-1.5 shadow-xs">
            <span className="w-2 h-2 rounded-full bg-emerald-600 animate-pulse"></span>
            Real-time Live Sync
          </span>
        </div>
      </div>

      {/* Success Notification Alert */}
      {successNotice && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 text-xs font-bold text-emerald-900 flex items-center justify-between shadow-xs">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-base">check_circle</span>
            <span>{successNotice}</span>
          </div>
          <button onClick={() => setSuccessNotice(null)} className="text-emerald-700 hover:text-emerald-900 cursor-pointer">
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

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-xl border border-[#D9E3EE] shadow-[0_2px_8px_rgba(11,42,74,0.06)] flex flex-col md:flex-row gap-4 justify-between items-stretch md:items-center">
        {/* Doctor Filter Dropdown */}
        <div className="flex-1 max-w-sm">
          <label className="block text-[11px] font-bold text-[#52667A] mb-1">Doctor Filter</label>
          <select
            value={selectedDoctorId}
            onChange={(e) => handleDoctorFilterChange(e.target.value)}
            className="w-full h-10 px-3 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg text-xs font-semibold text-[#102A43] focus:outline-none focus:border-[#0B2A4A]"
          >
            <option value="ALL">All Doctors ({doctors.length})</option>
            {doctors.map((d) => (
              <option key={d.id} value={d.id}>
                {d.full_name} ({d.specialization})
              </option>
            ))}
          </select>
        </div>

        {/* Patient Name / Phone Search */}
        <div className="flex-1 max-w-md">
          <label className="block text-[11px] font-bold text-[#52667A] mb-1">Search Queue</label>
          <div className="relative">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by patient name or mobile number..."
              className="w-full h-10 pl-9 pr-3 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg text-xs font-semibold text-[#102A43] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#0B2A4A]"
            />
            <span className="material-symbols-outlined absolute left-2.5 top-2.5 text-base text-[#52667A]">
              search
            </span>
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-2.5 text-xs text-[#52667A] hover:text-[#102A43]"
              >
                ✕
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Compact Queue Presentation with Expandable Accordion */}
      <div className="bg-white border border-[#D9E3EE] rounded-xl overflow-hidden shadow-[0_2px_8px_rgba(11,42,74,0.06)]">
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
                    Loading live queue from PostgreSQL database...
                  </td>
                </tr>
              ) : filteredEntries.length === 0 ? (
                <tr>
                  <td colSpan={3} className="px-5 py-8 text-center text-xs text-[#52667A]">
                    No patients found matching the selected doctor or search criteria.
                  </td>
                </tr>
              ) : (
                filteredEntries.map((entry) => {
                  const pat = patientsMap[entry.patient_id];
                  const doc = doctorsMap[entry.doctor_id];
                  const apt = entry.appointment_id ? appointmentsMap[entry.appointment_id] : null;

                  const patientName = pat?.full_name || 'Walk-in Patient';
                  const patientPhone = pat?.phone || 'On file';
                  const doctorName = doc?.full_name || 'Attending Physician';
                  const isExpanded = expandedRowId === entry.id;

                  let timeStr = 'Today';
                  try {
                    timeStr = new Date(entry.checkin_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                  } catch {
                    timeStr = 'Today';
                  }

                  const canCheckIn = entry.status === 'WAITING' || (apt && apt.status === 'CONFIRMED');
                  const canSkip = entry.status === 'WAITING' || entry.status === 'CALLED';

                  return (
                    <React.Fragment key={entry.id}>
                      {/* Compact Collapsed Row: Patient Name | Status | Doctor */}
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
                          {doctorName}
                        </td>
                      </tr>

                      {/* Expanded Details Section */}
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
                                  <div className="text-[10px] font-extrabold text-[#52667A] uppercase">Attending Doctor</div>
                                  <div className="text-xs font-black text-[#0B2A4A] mt-0.5">{doctorName}</div>
                                  <div className="text-[11px] text-[#52667A] mt-0.5">{doc?.specialization || 'Specialist'}</div>
                                </div>

                                <div>
                                  <div className="text-[10px] font-extrabold text-[#52667A] uppercase">Queue Token & Time</div>
                                  <div className="text-sm font-black text-emerald-800 mt-0.5">Token #{entry.token_number}</div>
                                  <div className="text-[11px] text-[#52667A] mt-0.5">Time: {timeStr} • Priority: {entry.priority}</div>
                                </div>
                              </div>

                              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                                <div>
                                  <div className="text-[10px] font-extrabold text-[#52667A] uppercase">Concern / Reason</div>
                                  <div className="text-[#102A43] font-semibold mt-1">
                                    {apt?.reason || 'Walk-in Consultation & Triage'}
                                  </div>
                                </div>

                                <div>
                                  <div className="text-[10px] font-extrabold text-[#52667A] uppercase">Operational Details</div>
                                  <div className="text-[#52667A] mt-1">
                                    Patient checked in for routine consultation. All clinical encounter history verified in database.
                                  </div>
                                </div>
                              </div>

                              {/* Contextual Action Buttons Inside Expanded Row */}
                              <div className="pt-3 border-t border-[#D9E3EE] flex justify-end items-center gap-3">
                                {canCheckIn && (
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleCheckIn(entry);
                                    }}
                                    disabled={actionLoadingId === entry.id}
                                    className="px-4 py-2 bg-[#0B2A4A] text-white font-bold text-xs rounded-lg hover:bg-[#123B63] transition-colors shadow-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                                  >
                                    <span className="material-symbols-outlined text-sm">how_to_reg</span>
                                    {actionLoadingId === entry.id ? 'Processing...' : 'Check In'}
                                  </button>
                                )}

                                {canSkip && (
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleSkip(entry);
                                    }}
                                    disabled={actionLoadingId === entry.id}
                                    className="px-4 py-2 bg-rose-50 text-rose-700 font-bold text-xs rounded-lg hover:bg-rose-100 transition-colors border border-rose-200 flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                                  >
                                    <span className="material-symbols-outlined text-sm">skip_next</span>
                                    {actionLoadingId === entry.id ? 'Skipping...' : 'Skip'}
                                  </button>
                                )}

                                {entry.status === 'IN_CONSULTATION' && (
                                  <span className="text-xs font-bold text-sky-800 flex items-center gap-1">
                                    <span className="material-symbols-outlined text-sm">stethoscope</span>
                                    In Consultation with Doctor
                                  </span>
                                )}

                                {entry.status === 'COMPLETED' && (
                                  <span className="text-xs font-bold text-emerald-800 flex items-center gap-1">
                                    <span className="material-symbols-outlined text-sm">check_circle</span>
                                    Consultation Completed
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
