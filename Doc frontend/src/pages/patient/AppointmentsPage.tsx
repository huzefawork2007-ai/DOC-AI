import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { AppointmentService } from '../../services/appointmentService';
import { DoctorService } from '../../services/doctorService';
import { PatientService } from '../../services/patientService';
import { QueueService } from '../../services/queueService';
import { AppointmentResponse, DoctorResponse, PatientResponse, PatientActiveTokenResponse } from '../../types';
import { ApiError } from '../../services/apiClient';

export const AppointmentsPage: React.FC = () => {
  const navigate = useNavigate();
  const [appointments, setAppointments] = useState<AppointmentResponse[]>([]);
  const [doctorsMap, setDoctorsMap] = useState<Record<string, DoctorResponse>>({});
  const [patientMe, setPatientMe] = useState<PatientResponse | null>(null);
  const [activeToken, setActiveToken] = useState<PatientActiveTokenResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<'upcoming' | 'past'>('upcoming');
  const [selectedDate, setSelectedDate] = useState<string>('');

  const fetchAllData = async (dateFilter?: string) => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const [apts, docs, me, token] = await Promise.all([
        AppointmentService.getMyAppointments(dateFilter),
        DoctorService.listDoctors(),
        PatientService.getMyProfile(),
        QueueService.getMyActiveToken().catch(() => null),
      ]);

      const docMap: Record<string, DoctorResponse> = {};
      docs.forEach((d) => {
        docMap[d.id] = d;
      });

      setAppointments(apts);
      setDoctorsMap(docMap);
      setPatientMe(me);
      setActiveToken(token);
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to load appointments from server.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchAllData(selectedDate || undefined);
  }, [selectedDate]);

  const isUpcoming = (status: string) => {
    return ['REQUESTED', 'CONFIRMED', 'BOOKED', 'CHECKED_IN', 'IN_QUEUE', 'WAITING', 'CALLED', 'IN_CONSULTATION'].includes(status);
  };

  const upcoming = appointments.filter((a) => isUpcoming(a.status));
  const past = appointments.filter((a) => !isUpcoming(a.status));

  const handleCancelApt = async (aptId: string) => {
    const reason = prompt('Please enter a cancellation reason (min. 3 characters):', 'Patient schedule conflict');
    if (!reason || reason.trim().length < 3) {
      if (reason !== null) alert('A cancellation reason of at least 3 characters is required.');
      return;
    }

    setActionLoadingId(aptId);
    try {
      await AppointmentService.cancelAppointment(aptId, {
        cancellation_reason: reason.trim(),
      });
      await fetchAllData(selectedDate || undefined);
    } catch (err: any) {
      alert(err.message || 'Failed to cancel appointment.');
    } finally {
      setActionLoadingId(null);
    }
  };

  const formatDateTime = (isoString: string) => {
    try {
      const d = new Date(isoString);
      return {
        date: d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }),
        time: d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
      };
    } catch {
      return { date: isoString, time: '' };
    }
  };

  const listToRender = activeTab === 'upcoming' ? upcoming : past;

  return (
    <div className="space-y-6 antialiased">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#102A43]">My Appointments</h1>
          <p className="text-xs text-[#52667A] mt-1">
            View your booked consultations, assigned queue token number, and past visits. Arrival check-in is completed by clinic reception staff.
          </p>
        </div>
        <Link
          to="/patient/doctors"
          className="px-4 py-2 bg-[#0B2A4A] text-white font-bold text-xs rounded-lg hover:bg-[#123B63] transition-colors shadow-xs flex items-center gap-1.5"
        >
          <span className="material-symbols-outlined text-sm">add</span>
          Book New Appointment
        </Link>
      </div>

      {/* Error Alert */}
      {errorMessage && (
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 text-xs text-rose-800 flex items-center gap-2">
          <span className="material-symbols-outlined text-rose-600">error</span>
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Tabs & Date Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#D9E3EE] pb-2">
        <div className="flex">
          <button
            onClick={() => setActiveTab('upcoming')}
            className={`px-4 py-2.5 font-bold text-xs border-b-2 transition-colors cursor-pointer ${
              activeTab === 'upcoming'
                ? 'border-[#0B2A4A] text-[#0B2A4A]'
                : 'border-transparent text-[#52667A] hover:text-[#102A43]'
            }`}
          >
            Upcoming Visits ({upcoming.length})
          </button>
          <button
            onClick={() => setActiveTab('past')}
            className={`px-4 py-2.5 font-bold text-xs border-b-2 transition-colors cursor-pointer ${
              activeTab === 'past'
                ? 'border-[#0B2A4A] text-[#0B2A4A]'
                : 'border-transparent text-[#52667A] hover:text-[#102A43]'
            }`}
          >
            Past Visits & History ({past.length})
          </button>
        </div>

        <div className="flex items-center gap-2">
          <label className="text-[11px] font-bold text-[#52667A]">Filter by Date:</label>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="h-9 px-3 bg-white border border-[#D9E3EE] rounded-lg text-xs font-semibold text-[#102A43] focus:outline-none focus:border-[#0B2A4A]"
          />
          {selectedDate && (
            <button
              onClick={() => setSelectedDate('')}
              className="px-2.5 py-1.5 text-[11px] font-bold text-[#0B2A4A] bg-[#EEF4FA] hover:bg-[#D9E3EE] rounded-lg cursor-pointer transition-colors"
            >
              All Dates
            </button>
          )}
        </div>
      </div>

      {/* Loading Screen */}
      {isLoading && (
        <div className="bg-white border border-[#D9E3EE] rounded-xl p-12 text-center space-y-3 shadow-xs">
          <div className="w-8 h-8 border-3 border-[#0B2A4A] border-t-transparent rounded-full animate-spin mx-auto"></div>
          <p className="text-xs font-bold text-[#52667A]">Loading appointments from PostgreSQL backend...</p>
        </div>
      )}

      {/* Appointment Cards */}
      {!isLoading && listToRender.length === 0 ? (
        <div className="bg-white border border-[#D9E3EE] rounded-xl p-8 text-center space-y-3 shadow-[0_2px_8px_rgba(11,42,74,0.06)]">
          <div className="w-12 h-12 bg-[#EEF4FA] rounded-full flex items-center justify-center mx-auto text-[#0B2A4A]">
            <span className="material-symbols-outlined text-2xl">event_busy</span>
          </div>
          <p className="text-xs font-bold text-[#102A43]">No {activeTab} appointments found.</p>
          {activeTab === 'upcoming' && (
            <Link
              to="/patient/doctors"
              className="inline-block px-4 py-2 bg-[#0B2A4A] text-white font-bold text-xs rounded-lg hover:bg-[#123B63] transition-colors shadow-xs"
            >
              Book an Appointment
            </Link>
          )}
        </div>
      ) : (
        !isLoading && (
          <div className="space-y-4">
            {listToRender.map((apt) => {
              const doc = doctorsMap[apt.doctor_id];
              const docName = doc ? doc.full_name : 'Clinic Physician';
              const docSpecialty = doc ? doc.specialization : 'General Medicine';
              const { date, time } = formatDateTime(apt.scheduled_start);
              const matchedTokenNumber =
                activeToken &&
                (activeToken.appointment_id === apt.id || activeToken.doctor_id === apt.doctor_id) &&
                isUpcoming(apt.status)
                  ? activeToken.token_number
                  : null;

              return (
                <div
                  key={apt.id}
                  className="bg-white border border-[#D9E3EE] rounded-xl p-5 shadow-[0_2px_8px_rgba(11,42,74,0.06)] flex flex-col md:flex-row justify-between items-start md:items-center gap-4"
                >
                  <div className="flex items-start gap-4">
                    <div className="w-14 h-14 rounded-xl bg-[#EEF4FA] border border-[#D9E3EE] flex items-center justify-center text-[#0B2A4A] flex-shrink-0">
                      <span className="material-symbols-outlined text-2xl">stethoscope</span>
                    </div>
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-extrabold text-sm text-[#102A43]">{docName}</h3>
                        <span
                          className={
                            apt.status === 'CONFIRMED' || apt.status === 'BOOKED'
                              ? 'status-booked'
                              : apt.status === 'CHECKED_IN'
                              ? 'status-checked-in'
                              : apt.status === 'IN_QUEUE' || apt.status === 'WAITING'
                              ? 'status-waiting'
                              : apt.status === 'COMPLETED'
                              ? 'status-completed'
                              : 'status-cancelled'
                          }
                        >
                          {apt.status}
                        </span>
                        {matchedTokenNumber !== null && (
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-[#0B2A4A] text-white">
                            Token #{matchedTokenNumber}
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-bold text-[#0B2A4A]">{docSpecialty}</p>
                      <div className="flex flex-wrap gap-3 text-xs text-[#52667A] pt-1">
                        <span className="flex items-center gap-1">
                          <span className="material-symbols-outlined text-xs">calendar_today</span>
                          {date}
                        </span>
                        <span className="flex items-center gap-1">
                          <span className="material-symbols-outlined text-xs">schedule</span>
                          {time}
                        </span>
                        {apt.reason && (
                          <span className="flex items-center gap-1 text-[11px] text-[#52667A]">
                            <span className="font-semibold text-[#102A43]">Reason:</span> {apt.reason}
                          </span>
                        )}
                      </div>
                      {(apt.status === 'CONFIRMED' || apt.status === 'BOOKED') && (
                        <p className="text-[11px] font-semibold text-amber-700 pt-0.5 flex items-center gap-1">
                          <span className="material-symbols-outlined text-xs">info</span>
                          Show your token at the clinic reception desk for staff check-in.
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 w-full md:w-auto pt-3 md:pt-0 border-t md:border-t-0 border-[#D9E3EE]">
                    {(apt.status === 'CONFIRMED' || apt.status === 'BOOKED') && (
                      <>
                        <button
                          onClick={() => navigate('/patient/queue')}
                          className="flex-1 md:flex-initial px-4 py-2 bg-[#123B63] text-white font-bold text-xs rounded-lg hover:bg-[#071D33] transition-colors shadow-xs flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-sm">confirmation_number</span>
                          {matchedTokenNumber !== null ? `Token #${matchedTokenNumber} · Queue` : 'View Token'}
                        </button>
                        <button
                          onClick={() => handleCancelApt(apt.id)}
                          disabled={actionLoadingId === apt.id}
                          className="px-3 py-2 bg-[#FEE2E2] text-[#991B1B] font-bold text-xs rounded-lg hover:bg-[#FCA5A5] transition-colors border border-[#FCA5A5] cursor-pointer disabled:opacity-60"
                        >
                          Cancel
                        </button>
                      </>
                    )}

                    {(apt.status === 'WAITING' || apt.status === 'CHECKED_IN' || apt.status === 'IN_QUEUE' || apt.status === 'CALLED' || apt.status === 'IN_CONSULTATION') && (
                      <button
                        onClick={() => navigate('/patient/queue')}
                        className="flex-1 md:flex-initial px-4 py-2 bg-[#123B63] text-white font-bold text-xs rounded-lg hover:bg-[#071D33] transition-colors shadow-xs flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-sm">live_tv</span>
                        View Live Tracker
                      </button>
                    )}

                    {apt.status === 'COMPLETED' && (
                      <Link
                        to="/patient/records"
                        className="flex-1 md:flex-initial px-4 py-2 bg-[#EEF4FA] text-[#0B2A4A] font-bold text-xs rounded-lg hover:bg-[#D9E3EE] transition-colors flex items-center justify-center gap-1 border border-[#D9E3EE]"
                      >
                        <span className="material-symbols-outlined text-sm">description</span>
                        View Visit Summary
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )
      )}
    </div>
  );
};
