import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { PatientService } from '../../services/patientService';
import { AppointmentService } from '../../services/appointmentService';
import { DoctorService } from '../../services/doctorService';
import { QueueService } from '../../services/queueService';
import { websocketService, QueueEventPayload } from '../../services/websocketService';
import { PatientResponse, AppointmentResponse, DoctorResponse, PatientActiveTokenResponse } from '../../types';

export const PatientDashboard: React.FC = () => {
  const [patient, setPatient] = useState<PatientResponse | null>(null);
  const [appointments, setAppointments] = useState<AppointmentResponse[]>([]);
  const [doctorsMap, setDoctorsMap] = useState<Record<string, DoctorResponse>>({});
  const [activeToken, setActiveToken] = useState<PatientActiveTokenResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isWsConnected, setIsWsConnected] = useState<boolean>(false);
  const [liveNotification, setLiveNotification] = useState<string | null>(null);

  const fetchDashboardData = async () => {
    try {
      const [pat, apts, docs, tokenData] = await Promise.all([
        PatientService.getMyProfile(),
        AppointmentService.getMyAppointments(),
        DoctorService.listDoctors(),
        QueueService.getMyActiveToken().catch(() => null),
      ]);

      const dMap: Record<string, DoctorResponse> = {};
      docs.forEach((d) => {
        dMap[d.id] = d;
      });

      setPatient(pat);
      setAppointments(apts);
      setDoctorsMap(dMap);
      setActiveToken(tokenData);

      // Connect to patient's real-time channel
      if (pat) {
        websocketService.connectPatient(pat.id);
        setIsWsConnected(websocketService.getIsConnected());
      }
    } catch {
      // Best effort load
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();

    const unsubscribe = websocketService.subscribe((event: QueueEventPayload) => {
      // Refresh state on real-time event
      fetchDashboardData();

      if (event.event === 'TOKEN_CALLED' || event.event === 'PATIENT_CALLED') {
        setLiveNotification('🔔 Your token has been called by the doctor! Please proceed to the consultation room.');
      } else if (event.event === 'CONSULTATION_STARTED') {
        setLiveNotification('🩺 Your consultation with the doctor has started.');
      } else if (event.event === 'CONSULTATION_COMPLETED') {
        setLiveNotification('✓ Your consultation is completed. Medical encounter notes & prescriptions have been updated.');
      } else if (event.event === 'TOKEN_GENERATED' || event.event === 'APPOINTMENT_CHECKED_IN') {
        setLiveNotification('✓ You have been checked in at the clinic! Your queue token is active.');
      } else if (event.event === 'PRESCRIPTION_CREATED') {
        setLiveNotification('💊 New prescription has been added to your medical records.');
      }
    });

    return () => {
      unsubscribe();
      websocketService.disconnect();
    };
  }, []);

  const isUpcoming = (status: string) => {
    return ['REQUESTED', 'CONFIRMED', 'BOOKED', 'CHECKED_IN', 'IN_QUEUE', 'WAITING', 'CALLED', 'IN_CONSULTATION'].includes(status);
  };

  const upcomingApts = appointments.filter((a) => isUpcoming(a.status));
  const todayApt = upcomingApts[0];

  const formatDateTime = (isoString: string) => {
    try {
      const d = new Date(isoString);
      return {
        date: d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }),
        time: d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
      };
    } catch {
      return { date: isoString, time: '' };
    }
  };

  const activeDoc = todayApt ? doctorsMap[todayApt.doctor_id] : null;
  const { date: aptDate, time: aptTime } = todayApt ? formatDateTime(todayApt.scheduled_start) : { date: '', time: '' };

  const queueStatus = activeToken?.queue_status || (todayApt ? todayApt.status : null);
  const isCheckedIn = !!activeToken?.token_number || queueStatus === 'CHECKED_IN' || queueStatus === 'IN_QUEUE' || queueStatus === 'WAITING' || queueStatus === 'CALLED' || queueStatus === 'IN_CONSULTATION' || queueStatus === 'COMPLETED';
  const isCalled = queueStatus === 'CALLED';
  const isInConsultation = queueStatus === 'IN_CONSULTATION';
  const isCompleted = queueStatus === 'COMPLETED';

  return (
    <div className="space-y-6 antialiased">
      {/* Live Notification Banner */}
      {liveNotification && (
        <div className="p-4 bg-emerald-600 text-white rounded-xl shadow-lg flex items-center justify-between animate-bounce-short">
          <div className="flex items-center gap-3">
            <span className="material-symbols-outlined text-2xl">campaign</span>
            <span className="font-bold text-xs md:text-sm">{liveNotification}</span>
          </div>
          <button
            onClick={() => setLiveNotification(null)}
            className="text-white hover:text-emerald-100 p-1 rounded-full cursor-pointer"
          >
            <span className="material-symbols-outlined text-sm">close</span>
          </button>
        </div>
      )}

      {/* Top Banner */}
      <div className="bg-[#0B2A4A] text-white rounded-xl p-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 shadow-[0_2px_12px_rgba(11,42,74,0.1)]">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="bg-white/15 text-white px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider border border-white/20">
              CarePoint Patient Portal
            </span>
            <span className="flex items-center gap-1 text-[11px] font-semibold text-emerald-400 bg-emerald-950/40 px-2 py-0.5 rounded-full border border-emerald-500/30">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
              Live Connected
            </span>
          </div>
          <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">
            Welcome back, {patient?.full_name || 'Patient'}
          </h1>
          <p className="text-xs text-white/80 mt-1">
            Phone: {patient?.phone || 'On file'} | Gender: {patient?.gender || 'Unspecified'} | Blood Group: {patient?.blood_group || 'O+'}
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            to="/patient/doctors"
            className="px-4 py-2 bg-white text-[#0B2A4A] font-extrabold text-xs rounded-lg hover:bg-[#EEF4FA] transition-colors flex items-center gap-1.5 shadow-xs"
          >
            <span className="material-symbols-outlined text-sm">calendar_add_on</span>
            Book Appointment
          </Link>
          <Link
            to="/patient/queue"
            className="px-4 py-2 bg-[#123B63] text-white font-semibold text-xs rounded-lg hover:bg-white/20 transition-colors border border-white/20 flex items-center gap-1.5"
          >
            <span className="material-symbols-outlined text-sm">queue</span>
            Live Queue Tracker
          </Link>
        </div>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="stat-card">
          <div className="stat-label">Upcoming Appointments</div>
          <div className="stat-value">{upcomingApts.length}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Total Visits History</div>
          <div className="stat-value text-[#123B63]">{appointments.length}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Queue Token</div>
          <div className="stat-value text-emerald-700">
            {activeToken?.token_number ? `#${activeToken.token_number}` : 'None'}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Verified History Records</div>
          <div className="stat-value text-[#0B2A4A]">{patient?.reported_histories?.length || 0}</div>
        </div>
      </div>

      {/* Main Real-Time Workflow Card: Live Appointment Tracker */}
      <div className="bg-white border border-[#D9E3EE] rounded-2xl p-6 shadow-[0_2px_12px_rgba(11,42,74,0.06)] space-y-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b border-[#D9E3EE] pb-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="relative flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-600"></span>
              </span>
              <h2 className="text-lg font-extrabold text-[#102A43]">Live Appointment & Clinic Workflow</h2>
            </div>
            <p className="text-xs text-[#52667A] mt-0.5">
              Live updates delivered via WebSocket directly from the clinic staff and attending doctor.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-mono text-[#52667A] bg-[#F8FAFC] px-2.5 py-1 rounded-md border border-[#D9E3EE]">
              ● Connected
            </span>
          </div>
        </div>

        {todayApt || activeToken ? (
          <div className="space-y-6">
            {/* Real-time Stage Progression Bar */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              {/* Step 1: Booked */}
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-emerald-600 text-white flex items-center justify-center font-bold text-xs flex-shrink-0">
                  <span className="material-symbols-outlined text-base">check</span>
                </div>
                <div>
                  <div className="text-xs font-extrabold text-emerald-950">Appointment Booked</div>
                  <div className="text-[10px] text-emerald-800">Confirmed in system</div>
                </div>
              </div>

              {/* Step 2: Checked In */}
              <div
                className={`p-3 rounded-xl border flex items-center gap-3 transition-all ${
                  isCheckedIn
                    ? 'bg-emerald-50 border-emerald-200'
                    : 'bg-[#F8FAFC] border-[#D9E3EE]'
                }`}
              >
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs flex-shrink-0 ${
                    isCheckedIn
                      ? 'bg-emerald-600 text-white'
                      : 'bg-[#D9E3EE] text-[#52667A]'
                  }`}
                >
                  <span className="material-symbols-outlined text-base">
                    {isCheckedIn ? 'check' : 'schedule'}
                  </span>
                </div>
                <div>
                  <div className={`text-xs font-extrabold ${isCheckedIn ? 'text-emerald-950' : 'text-[#52667A]'}`}>
                    {isCheckedIn ? 'Checked In by Staff' : 'Waiting for Arrival'}
                  </div>
                  <div className="text-[10px] text-[#52667A]">
                    {isCheckedIn ? 'Queue token issued' : 'Check-in pending at desk'}
                  </div>
                </div>
              </div>

              {/* Step 3: Called / In Consultation */}
              <div
                className={`p-3 rounded-xl border flex items-center gap-3 transition-all ${
                  isCalled || isInConsultation || isCompleted
                    ? 'bg-emerald-50 border-emerald-200'
                    : 'bg-[#F8FAFC] border-[#D9E3EE]'
                }`}
              >
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs flex-shrink-0 ${
                    isCalled || isInConsultation || isCompleted
                      ? 'bg-emerald-600 text-white'
                      : 'bg-[#D9E3EE] text-[#52667A]'
                  }`}
                >
                  <span className="material-symbols-outlined text-base">
                    {isCalled ? 'campaign' : isInConsultation || isCompleted ? 'check' : 'hourglass_empty'}
                  </span>
                </div>
                <div>
                  <div className={`text-xs font-extrabold ${isCalled || isInConsultation || isCompleted ? 'text-emerald-950' : 'text-[#52667A]'}`}>
                    {isCalled ? 'Doctor Calling You' : isInConsultation ? 'In Consultation' : 'Doctor Consultation'}
                  </div>
                  <div className="text-[10px] text-[#52667A]">
                    {isCalled ? 'Proceed to room' : isInConsultation ? 'Active clinical review' : 'Awaiting turn'}
                  </div>
                </div>
              </div>

              {/* Step 4: Completed */}
              <div
                className={`p-3 rounded-xl border flex items-center gap-3 transition-all ${
                  isCompleted
                    ? 'bg-emerald-50 border-emerald-200'
                    : 'bg-[#F8FAFC] border-[#D9E3EE]'
                }`}
              >
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs flex-shrink-0 ${
                    isCompleted
                      ? 'bg-emerald-600 text-white'
                      : 'bg-[#D9E3EE] text-[#52667A]'
                  }`}
                >
                  <span className="material-symbols-outlined text-base">done_all</span>
                </div>
                <div>
                  <div className={`text-xs font-extrabold ${isCompleted ? 'text-emerald-950' : 'text-[#52667A]'}`}>
                    {isCompleted ? 'Visit Completed' : 'Completed'}
                  </div>
                  <div className="text-[10px] text-[#52667A]">
                    {isCompleted ? 'Notes & Rx ready' : 'Final visit sign-off'}
                  </div>
                </div>
              </div>
            </div>

            {/* High-Alert Status Banners */}
            {isCalled && (
              <div className="p-5 bg-amber-500 text-white rounded-xl shadow-md flex items-center gap-4 animate-pulse">
                <span className="material-symbols-outlined text-4xl">campaign</span>
                <div>
                  <h3 className="font-extrabold text-base">Your Token #{activeToken?.token_number} Has Been Called!</h3>
                  <p className="text-xs text-amber-100 mt-0.5">
                    Dr. {activeToken?.doctor_name || activeDoc?.full_name || 'Physician'} is ready to see you. Please proceed to the consultation room.
                  </p>
                </div>
              </div>
            )}

            {isInConsultation && (
              <div className="p-4 bg-sky-600 text-white rounded-xl shadow-md flex items-center gap-4">
                <span className="material-symbols-outlined text-3xl">stethoscope</span>
                <div>
                  <h3 className="font-extrabold text-sm">Consultation in Progress</h3>
                  <p className="text-xs text-sky-100 mt-0.5">
                    Doctor is currently recording your clinical encounter, vitals, and diagnostic notes.
                  </p>
                </div>
              </div>
            )}

            {isCompleted && (
              <div className="p-4 bg-emerald-700 text-white rounded-xl shadow-md flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span className="material-symbols-outlined text-3xl">check_circle</span>
                  <div>
                    <h3 className="font-extrabold text-sm">Consultation Completed</h3>
                    <p className="text-xs text-emerald-100 mt-0.5">
                      Your encounter summary and e-prescriptions are now safely recorded in your medical records.
                    </p>
                  </div>
                </div>
                <Link
                  to="/patient/records"
                  className="px-4 py-2 bg-white text-emerald-900 font-extrabold text-xs rounded-lg hover:bg-emerald-50 transition-colors shadow-xs flex-shrink-0"
                >
                  View Medical Records
                </Link>
              </div>
            )}

            {/* Details Grid: Doctor & Token Position */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-[#F8FAFC] p-5 rounded-xl border border-[#D9E3EE]">
              {/* Doctor Details */}
              <div className="space-y-3">
                <h3 className="text-xs font-bold text-[#52667A] uppercase tracking-wider">Scheduled Practitioner</h3>
                <div className="flex items-start gap-3">
                  <div className="w-12 h-12 rounded-xl bg-[#EEF4FA] border border-[#D9E3EE] flex items-center justify-center text-[#0B2A4A] flex-shrink-0">
                    <span className="material-symbols-outlined text-2xl">medical_services</span>
                  </div>
                  <div>
                    <h4 className="font-extrabold text-sm text-[#102A43]">
                      {activeToken?.doctor_name || activeDoc?.full_name || 'Dr. Gregory House'}
                    </h4>
                    <p className="text-xs font-bold text-[#0B2A4A]">
                      {activeToken?.specialization || activeDoc?.specialization || 'Internal Medicine'}
                    </p>
                    <p className="text-[11px] text-[#52667A] mt-1 flex items-center gap-1">
                      <span className="material-symbols-outlined text-xs">location_on</span>
                      {activeToken?.clinic_name || 'CarePoint Main Medical Center'} ({activeToken?.department_name || 'General Medicine'})
                    </p>
                    <p className="text-[11px] text-[#52667A] flex items-center gap-1">
                      <span className="material-symbols-outlined text-xs">schedule</span>
                      {aptDate} • {aptTime}
                    </p>
                  </div>
                </div>
              </div>

              {/* Live Queue Position & Token */}
              <div className="space-y-3 border-t md:border-t-0 md:border-l border-[#D9E3EE] pt-4 md:pt-0 md:pl-6">
                <h3 className="text-xs font-bold text-[#52667A] uppercase tracking-wider">Queue Position & Token</h3>
                {activeToken?.token_number ? (
                  <div className="grid grid-cols-3 gap-2">
                    <div className="bg-white p-3 rounded-lg border border-[#D9E3EE] text-center">
                      <div className="text-[10px] text-[#52667A] font-bold">YOUR TOKEN</div>
                      <div className="text-xl font-black text-[#0B2A4A]">#{activeToken.token_number}</div>
                    </div>
                    <div className="bg-white p-3 rounded-lg border border-[#D9E3EE] text-center">
                      <div className="text-[10px] text-[#52667A] font-bold">STATUS</div>
                      <div className="text-xs font-extrabold text-emerald-700 uppercase mt-1">
                        {activeToken.queue_status || 'WAITING'}
                      </div>
                    </div>
                    <div className="bg-white p-3 rounded-lg border border-[#D9E3EE] text-center">
                      <div className="text-[10px] text-[#52667A] font-bold">PATIENTS AHEAD</div>
                      <div className="text-xl font-black text-amber-700">{activeToken.patients_ahead}</div>
                    </div>
                  </div>
                ) : (
                  <div className="p-4 bg-white rounded-lg border border-[#D9E3EE] text-center space-y-1">
                    <p className="text-xs font-bold text-[#102A43]">Check-in pending at reception</p>
                    <p className="text-[11px] text-[#52667A]">
                      When you physically arrive at the clinic, the front desk staff will check you in and your digital queue token will appear here automatically.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="text-center py-8 space-y-3">
            <div className="w-12 h-12 bg-[#EEF4FA] rounded-full flex items-center justify-center mx-auto text-[#0B2A4A]">
              <span className="material-symbols-outlined text-2xl">event_available</span>
            </div>
            <p className="text-xs font-bold text-[#102A43]">No active appointments scheduled for today.</p>
            <p className="text-[11px] text-[#52667A] max-w-sm mx-auto">
              Book a consultation with our specialist medical practitioners to schedule your next visit.
            </p>
            <Link
              to="/patient/doctors"
              className="px-5 py-2.5 bg-[#0B2A4A] text-white font-bold text-xs rounded-lg hover:bg-[#123B63] transition-colors inline-flex items-center gap-1.5 shadow-xs"
            >
              <span className="material-symbols-outlined text-sm">person_search</span>
              Find a Doctor & Book
            </Link>
          </div>
        )}
      </div>

      {/* Quick Action Cards Grid */}
      <div>
        <h2 className="text-sm font-bold text-[#102A43] mb-3">Quick Services</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Link
            to="/patient/doctors"
            className="p-4 bg-white border border-[#D9E3EE] hover:border-[#0B2A4A] rounded-xl transition-all flex flex-col items-start gap-2 group shadow-[0_2px_8px_rgba(11,42,74,0.06)]"
          >
            <div className="w-10 h-10 rounded-lg bg-[#EEF4FA] text-[#0B2A4A] flex items-center justify-center group-hover:bg-[#0B2A4A] group-hover:text-white transition-all">
              <span className="material-symbols-outlined">person_search</span>
            </div>
            <div>
              <p className="text-xs font-bold text-[#102A43] group-hover:text-[#0B2A4A] transition-colors">Find a Doctor</p>
              <p className="text-[10px] text-[#52667A] mt-0.5">Browse specialists & check availability</p>
            </div>
          </Link>

          <Link
            to="/patient/appointments"
            className="p-4 bg-white border border-[#D9E3EE] hover:border-[#0B2A4A] rounded-xl transition-all flex flex-col items-start gap-2 group shadow-[0_2px_8px_rgba(11,42,74,0.06)]"
          >
            <div className="w-10 h-10 rounded-lg bg-[#EEF4FA] text-[#0B2A4A] flex items-center justify-center group-hover:bg-[#0B2A4A] group-hover:text-white transition-all">
              <span className="material-symbols-outlined">calendar_month</span>
            </div>
            <div>
              <p className="text-xs font-bold text-[#102A43] group-hover:text-[#0B2A4A] transition-colors">My Appointments</p>
              <p className="text-[10px] text-[#52667A] mt-0.5">View history & upcoming bookings</p>
            </div>
          </Link>

          <Link
            to="/patient/records"
            className="p-4 bg-white border border-[#D9E3EE] hover:border-[#0B2A4A] rounded-xl transition-all flex flex-col items-start gap-2 group shadow-[0_2px_8px_rgba(11,42,74,0.06)]"
          >
            <div className="w-10 h-10 rounded-lg bg-[#EEF4FA] text-[#0B2A4A] flex items-center justify-center group-hover:bg-[#0B2A4A] group-hover:text-white transition-all">
              <span className="material-symbols-outlined">folder_shared</span>
            </div>
            <div>
              <p className="text-xs font-bold text-[#102A43] group-hover:text-[#0B2A4A] transition-colors">Medical Records</p>
              <p className="text-[10px] text-[#52667A] mt-0.5">Clinical notes & e-prescriptions</p>
            </div>
          </Link>

          <Link
            to="/patient/queue"
            className="p-4 bg-white border border-[#D9E3EE] hover:border-[#0B2A4A] rounded-xl transition-all flex flex-col items-start gap-2 group shadow-[0_2px_8px_rgba(11,42,74,0.06)]"
          >
            <div className="w-10 h-10 rounded-lg bg-[#EEF4FA] text-[#0B2A4A] flex items-center justify-center group-hover:bg-[#0B2A4A] group-hover:text-white transition-all">
              <span className="material-symbols-outlined">live_tv</span>
            </div>
            <div>
              <p className="text-xs font-bold text-[#102A43] group-hover:text-[#0B2A4A] transition-colors">Live Token Monitor</p>
              <p className="text-[10px] text-[#52667A] mt-0.5">Track your personal queue position</p>
            </div>
          </Link>
        </div>
      </div>
    </div>
  );
};
