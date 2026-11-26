import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { DoctorService } from '../../services/doctorService';
import { QueueService } from '../../services/queueService';
import { DoctorResponse, QueueEntryResponse } from '../../types';

export const StaffWalkInsPage: React.FC = () => {
  const navigate = useNavigate();
  const [doctors, setDoctors] = useState<DoctorResponse[]>([]);
  const [selectedDoctorId, setSelectedDoctorId] = useState<string>('');
  const [fullName, setFullName] = useState<string>('');
  const [phone, setPhone] = useState<string>('');
  const [concern, setConcern] = useState<string>('');
  const [details, setDetails] = useState<string>('');
  const [priority, setPriority] = useState<'NORMAL' | 'URGENT' | 'EMERGENCY'>('NORMAL');
  const [registeredToken, setRegisteredToken] = useState<QueueEntryResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const loadDoctors = async () => {
      setIsLoading(true);
      try {
        const docs = await DoctorService.listDoctors();
        setDoctors(docs);
        if (docs.length > 0) {
          setSelectedDoctorId(docs[0].id);
        }
      } catch (err: any) {
        setErrorMessage(err.message || 'Failed to load doctor directory.');
      } finally {
        setIsLoading(false);
      }
    };
    loadDoctors();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !phone.trim() || !selectedDoctorId) {
      setErrorMessage('Please provide patient name, phone number, and select an attending doctor.');
      return;
    }

    const doctor = doctors.find((d) => d.id === selectedDoctorId);
    if (!doctor) return;

    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      const token = await QueueService.registerWalkIn({
        clinic_id: doctor.clinic_id,
        department_id: doctor.department_id,
        doctor_id: doctor.id,
        patient_full_name: fullName.trim(),
        patient_phone: phone.trim(),
        concern: concern.trim() || undefined,
        details: details.trim() || undefined,
        priority,
      });
      setRegisteredToken(token);
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to register walk-in patient.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl mx-auto antialiased">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-extrabold text-[#102A43]">Walk-in Patient Triage & Registration</h1>
        <p className="text-xs text-[#52667A] mt-1">
          Issue immediate queue tokens for non-appointment arrivals and triage priority without manual UUID inputs.
        </p>
      </div>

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

      {registeredToken ? (
        <div className="bg-white border border-[#D9E3EE] rounded-2xl p-8 text-center space-y-4 shadow-[0_2px_12px_rgba(11,42,74,0.08)]">
          <div className="w-16 h-16 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full flex items-center justify-center mx-auto">
            <span className="material-symbols-outlined text-3xl">confirmation_number</span>
          </div>

          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-[#52667A]">Walk-in Queue Token Issued</span>
            <div className="my-3">
              <span className="text-4xl font-black bg-[#EEF4FA] text-[#0B2A4A] px-6 py-2 rounded-xl border border-[#D9E3EE]">
                #{registeredToken.token_number}
              </span>
            </div>
            <h2 className="text-sm font-bold text-[#102A43]">{fullName} ({phone})</h2>
            <p className="text-xs text-amber-700 font-bold mt-1">Priority: {registeredToken.priority} • Status: {registeredToken.status}</p>
          </div>

          <div className="pt-4 flex flex-col sm:flex-row gap-3 justify-center">
            <button
              onClick={() => {
                setRegisteredToken(null);
                setFullName('');
                setPhone('');
                setConcern('');
                setDetails('');
              }}
              className="px-6 py-2.5 bg-[#EEF4FA] hover:bg-[#D9E3EE] text-[#0B2A4A] font-bold text-xs rounded-lg transition-colors border border-[#D9E3EE] cursor-pointer"
            >
              + Register Another Walk-in
            </button>
            <button
              onClick={() => navigate('/staff/queue')}
              className="px-6 py-2.5 bg-[#0B2A4A] hover:bg-[#123B63] text-white font-bold text-xs rounded-lg transition-colors shadow-xs cursor-pointer"
            >
              View in Live Queue Console
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="bg-white border border-[#D9E3EE] rounded-xl p-6 shadow-[0_2px_8px_rgba(11,42,74,0.06)] space-y-4">
          <h3 className="text-sm font-bold text-[#102A43] border-b border-[#D9E3EE] pb-3 flex items-center gap-2">
            <span className="material-symbols-outlined text-[#0B2A4A] text-base">person_add</span>
            Patient Details & Clinical Triage
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#102A43]">
                Patient Full Name <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. John Doe"
                required
                className="w-full h-10 px-3 border border-[#D9E3EE] rounded-lg bg-[#F8FAFC] text-xs font-semibold text-[#102A43] focus:outline-none focus:border-[#0B2A4A]"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#102A43]">
                Mobile Number <span className="text-rose-600">*</span>
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="e.g. 555-019-2834"
                required
                className="w-full h-10 px-3 border border-[#D9E3EE] rounded-lg bg-[#F8FAFC] text-xs font-semibold text-[#102A43] focus:outline-none focus:border-[#0B2A4A]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#102A43]">
                Attending Doctor <span className="text-rose-600">*</span>
              </label>
              <select
                value={selectedDoctorId}
                onChange={(e) => setSelectedDoctorId(e.target.value)}
                disabled={isLoading}
                className="w-full h-10 px-3 border border-[#D9E3EE] rounded-lg bg-[#F8FAFC] text-xs font-semibold text-[#102A43] focus:outline-none focus:border-[#0B2A4A]"
              >
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.full_name} ({d.specialization})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#102A43]">Triage Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as any)}
                className="w-full h-10 px-3 border border-[#D9E3EE] rounded-lg bg-[#F8FAFC] text-xs font-semibold text-[#102A43] focus:outline-none focus:border-[#0B2A4A]"
              >
                <option value="NORMAL">Normal (Routine)</option>
                <option value="VIP">VIP / Urgent Triage</option>
                <option value="EMERGENCY">Emergency (Stat Attention)</option>
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-bold text-[#102A43]">Chief Concern / Reason for Visit</label>
            <input
              type="text"
              value={concern}
              onChange={(e) => setConcern(e.target.value)}
              placeholder="e.g. Acute abdominal pain, fever for 2 days"
              className="w-full h-10 px-3 border border-[#D9E3EE] rounded-lg bg-[#F8FAFC] text-xs font-semibold text-[#102A43] focus:outline-none focus:border-[#0B2A4A]"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-bold text-[#102A43]">Operational Triage Details & Notes</label>
            <textarea
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              rows={3}
              placeholder="Record vitals, allergy alerts, or nursing observations..."
              className="w-full p-3 border border-[#D9E3EE] rounded-lg bg-[#F8FAFC] text-xs font-semibold text-[#102A43] focus:outline-none focus:border-[#0B2A4A]"
            />
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={isSubmitting || isLoading}
              className="px-6 py-2.5 bg-[#0B2A4A] text-white font-bold text-xs rounded-lg hover:bg-[#123B63] transition-colors shadow-xs flex items-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <span className="material-symbols-outlined text-sm">how_to_reg</span>
              {isSubmitting ? 'Issuing Token...' : 'Register Walk-in & Issue Token'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
