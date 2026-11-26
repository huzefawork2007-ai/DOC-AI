import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { QueueService } from '../../services/queueService';
import { PatientService } from '../../services/patientService';
import { websocketService, QueueEventPayload } from '../../services/websocketService';
import { PatientResponse, PatientActiveTokenResponse } from '../../types';

export const LiveQueuePage: React.FC = () => {
  const [patientMe, setPatientMe] = useState<PatientResponse | null>(null);
  const [activeToken, setActiveToken] = useState<PatientActiveTokenResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<'LIVE' | 'CONNECTING' | 'OFFLINE'>('CONNECTING');
  const [liveEventNotice, setLiveEventNotice] = useState<string | null>(null);

  const fetchActiveTokenData = async () => {
    try {
      const data = await QueueService.getMyActiveToken();
      setActiveToken(data);
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to fetch personal queue state.');
    }
  };

  useEffect(() => {
    let isMounted = true;

    const initialize = async () => {
      setIsLoading(true);
      setErrorMessage(null);

      try {
        const [me, tokenData] = await Promise.all([
          PatientService.getMyProfile(),
          QueueService.getMyActiveToken().catch(() => null),
        ]);

        if (!isMounted) return;
        setPatientMe(me);
        setActiveToken(tokenData);

        if (me) {
          websocketService.connectPatient(me.id);
          setConnectionStatus('LIVE');
        }
      } catch (err: any) {
        if (isMounted) {
          setErrorMessage(err.message || 'Failed to initialize live queue monitor.');
          setConnectionStatus('OFFLINE');
        }
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    initialize();

    const unsubscribe = websocketService.subscribe((event: QueueEventPayload) => {
      fetchActiveTokenData();

      if (event.event === 'TOKEN_CALLED' || event.event === 'PATIENT_CALLED') {
        setLiveEventNotice('🔔 Your token has been called by the doctor! Please proceed to the consultation room.');
      } else if (event.event === 'CONSULTATION_STARTED') {
        setLiveEventNotice('🩺 Your consultation has started.');
      } else if (event.event === 'CONSULTATION_COMPLETED') {
        setLiveEventNotice('✓ Your consultation is completed.');
      } else if (event.event === 'TOKEN_GENERATED' || event.event === 'APPOINTMENT_CHECKED_IN') {
        setLiveEventNotice('✓ Check-in completed! Queue token active.');
      }
    });

    return () => {
      isMounted = false;
      unsubscribe();
      websocketService.disconnect();
    };
  }, []);

  const isCheckedIn = !!activeToken?.token_number;
  const isCalled = activeToken?.queue_status === 'CALLED';
  const isInConsultation = activeToken?.queue_status === 'IN_CONSULTATION';
  const isCompleted = activeToken?.queue_status === 'COMPLETED';

  return (
    <div className="space-y-6 antialiased max-w-4xl mx-auto">
      {/* Header Banner */}
      <div className="bg-[#0B2A4A] text-white rounded-xl p-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 shadow-[0_2px_12px_rgba(11,42,74,0.1)]">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="bg-white/15 text-white px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider border border-white/20">
              Personal Live Queue Monitor
            </span>
            <span className="flex items-center gap-1 text-[11px] font-semibold text-emerald-400 bg-emerald-950/40 px-2 py-0.5 rounded-full border border-emerald-500/30">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
              {connectionStatus === 'LIVE' ? 'Connected (Real-time)' : 'Connecting...'}
            </span>
          </div>
          <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">
            Live Consultation Status
          </h1>
          <p className="text-xs text-white/80 mt-1">
            Tracking patient token #{activeToken?.token_number || '---'} for {patientMe?.full_name || 'Patient'}
          </p>
        </div>

        <button
          onClick={fetchActiveTokenData}
          className="px-4 py-2 bg-white/10 hover:bg-white/20 text-white font-bold text-xs rounded-lg transition-colors border border-white/20 flex items-center gap-1.5 cursor-pointer shadow-xs"
        >
          <span className="material-symbols-outlined text-sm">refresh</span>
          Refresh Status
        </button>
      </div>

      {/* Live Event Notice Banner */}
      {liveEventNotice && (
        <div className="p-4 bg-emerald-600 text-white rounded-xl shadow-lg flex items-center justify-between animate-bounce-short">
          <div className="flex items-center gap-3">
            <span className="material-symbols-outlined text-2xl">campaign</span>
            <span className="font-bold text-xs md:text-sm">{liveEventNotice}</span>
          </div>
          <button
            onClick={() => setLiveEventNotice(null)}
            className="text-white hover:text-emerald-100 p-1 rounded-full cursor-pointer"
          >
            <span className="material-symbols-outlined text-sm">close</span>
          </button>
        </div>
      )}

      {/* Error Alert */}
      {errorMessage && (
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 text-xs text-rose-800 flex items-center gap-2">
          <span className="material-symbols-outlined text-rose-600">error</span>
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Main Token Display Card */}
      {isLoading ? (
        <div className="bg-white border border-[#D9E3EE] rounded-2xl p-12 text-center space-y-3 shadow-xs">
          <div className="w-8 h-8 border-3 border-[#0B2A4A] border-t-transparent rounded-full animate-spin mx-auto"></div>
          <p className="text-xs font-bold text-[#52667A]">Connecting to live queue monitor...</p>
        </div>
      ) : activeToken ? (
        <div className="bg-white border border-[#D9E3EE] rounded-2xl p-6 shadow-[0_2px_12px_rgba(11,42,74,0.06)] space-y-6">
          {/* Status Alert State */}
          {isCalled && (
            <div className="p-5 bg-amber-500 text-white rounded-xl shadow-md flex items-center gap-4 animate-pulse">
              <span className="material-symbols-outlined text-4xl">campaign</span>
              <div>
                <h3 className="font-extrabold text-base">Your Token #{activeToken.token_number} Has Been Called!</h3>
                <p className="text-xs text-amber-100 mt-0.5">
                  Dr. {activeToken.doctor_name} is waiting in the consultation room. Please proceed inside immediately.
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
                  You are currently in consultation with Dr. {activeToken.doctor_name}.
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
                    Your visit has concluded. Medical notes and prescriptions have been updated.
                  </p>
                </div>
              </div>
              <Link
                to="/patient/records"
                className="px-4 py-2 bg-white text-emerald-900 font-extrabold text-xs rounded-lg hover:bg-emerald-50 transition-colors shadow-xs"
              >
                View Records
              </Link>
            </div>
          )}

          {/* Token Hero Section */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-5 bg-[#F8FAFC] border border-[#D9E3EE] rounded-xl text-center">
              <div className="text-xs font-bold text-[#52667A] uppercase tracking-wider">Your Digital Token</div>
              <div className="text-4xl font-black text-[#0B2A4A] my-2">
                {activeToken.token_number ? `#${activeToken.token_number}` : 'Pending'}
              </div>
              <div className="text-[11px] text-[#52667A]">
                {isCheckedIn ? 'Issued at clinic reception' : 'Check-in required upon arrival'}
              </div>
            </div>

            <div className="p-5 bg-[#F8FAFC] border border-[#D9E3EE] rounded-xl text-center">
              <div className="text-xs font-bold text-[#52667A] uppercase tracking-wider">Current Status</div>
              <div className="text-lg font-extrabold text-emerald-700 uppercase my-3">
                {activeToken.queue_status || activeToken.appointment_status || 'CONFIRMED'}
              </div>
              <div className="text-[11px] text-[#52667A]">
                {isCalled ? 'Proceed to doctor' : isInConsultation ? 'Active review' : 'Waiting in clinic lounge'}
              </div>
            </div>

            <div className="p-5 bg-[#F8FAFC] border border-[#D9E3EE] rounded-xl text-center">
              <div className="text-xs font-bold text-[#52667A] uppercase tracking-wider">Patients Ahead</div>
              <div className="text-4xl font-black text-amber-700 my-2">
                {activeToken.patients_ahead}
              </div>
              <div className="text-[11px] text-[#52667A]">
                Estimated wait: ~{activeToken.patients_ahead * 15} minutes
              </div>
            </div>
          </div>

          {/* Attending Doctor & Facility Details */}
          <div className="p-5 bg-[#F8FAFC] border border-[#D9E3EE] rounded-xl flex items-start gap-4">
            <div className="w-14 h-14 rounded-xl bg-[#EEF4FA] border border-[#D9E3EE] flex items-center justify-center text-[#0B2A4A] flex-shrink-0">
              <span className="material-symbols-outlined text-3xl">stethoscope</span>
            </div>
            <div className="space-y-1">
              <h3 className="font-extrabold text-base text-[#102A43]">Dr. {activeToken.doctor_name}</h3>
              <p className="text-xs font-bold text-[#0B2A4A]">{activeToken.specialization || 'Medical Practitioner'}</p>
              <p className="text-xs text-[#52667A] flex items-center gap-1 pt-1">
                <span className="material-symbols-outlined text-sm">location_on</span>
                {activeToken.clinic_name} • {activeToken.department_name}
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-white border border-[#D9E3EE] rounded-2xl p-12 text-center space-y-4 shadow-xs">
          <div className="w-14 h-14 bg-[#EEF4FA] rounded-full flex items-center justify-center mx-auto text-[#0B2A4A]">
            <span className="material-symbols-outlined text-3xl">confirmation_number</span>
          </div>
          <h2 className="text-base font-extrabold text-[#102A43]">No Active Queue Token Today</h2>
          <p className="text-xs text-[#52667A] max-w-md mx-auto">
            You do not currently have an active queue token for today's clinic schedule. Tokens are issued by the reception desk when you arrive for a scheduled appointment.
          </p>
          <div className="pt-2 flex justify-center gap-3">
            <Link
              to="/patient/doctors"
              className="px-5 py-2.5 bg-[#0B2A4A] text-white font-bold text-xs rounded-lg hover:bg-[#123B63] transition-colors shadow-xs"
            >
              Book an Appointment
            </Link>
            <Link
              to="/patient/dashboard"
              className="px-5 py-2.5 bg-[#EEF4FA] text-[#0B2A4A] font-bold text-xs rounded-lg hover:bg-[#D9E3EE] transition-colors border border-[#D9E3EE]"
            >
              Back to Dashboard
            </Link>
          </div>
        </div>
      )}
    </div>
  );
};
