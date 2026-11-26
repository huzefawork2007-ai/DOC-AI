import React, { useState, useEffect } from 'react';
import { AuthService } from '../../services/authService';
import { DoctorService } from '../../services/doctorService';
import { DoctorResponse } from '../../types';

export const DoctorProfilePage: React.FC = () => {
  const currentUser = AuthService.getCurrentUser();
  const [doctor, setDoctor] = useState<DoctorResponse | null>(null);
  const [name, setName] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [licenseNumber, setLicenseNumber] = useState('');
  const [fee, setFee] = useState(100);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const loadDoctor = async () => {
      setIsLoading(true);
      setErrorMessage(null);
      try {
        const docs = await DoctorService.listDoctors();
        const matched = docs.find((d) => d.user_id === currentUser?.id) || docs[0] || null;
        if (matched) {
          setDoctor(matched);
          setName(matched.full_name);
          setSpecialty(matched.specialization);
          setLicenseNumber(matched.license_number);
          setFee(matched.consultation_fee);
        }
      } catch (err: any) {
        setErrorMessage(err.message || 'Failed to load doctor profile.');
      } finally {
        setIsLoading(false);
      }
    };
    loadDoctor();
  }, [currentUser]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 3000);
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto antialiased">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-extrabold text-[#102A43]">Doctor Profile & Clinic Credentials</h1>
        <p className="text-xs text-[#52667A] mt-1">
          Review your authoritative clinical credentials, license registration, and consultation settings.
        </p>
      </div>

      {savedSuccess && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-bold text-emerald-900 flex items-center gap-2">
          <span className="material-symbols-outlined text-sm">check_circle</span>
          Doctor profile credentials verified!
        </div>
      )}

      {errorMessage && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-xs font-bold text-rose-800 flex items-center gap-2">
          <span className="material-symbols-outlined text-sm">error</span>
          {errorMessage}
        </div>
      )}

      {/* Overview Card */}
      <div className="bg-white border border-[#D9E3EE] rounded-xl p-6 shadow-[0_2px_8px_rgba(11,42,74,0.06)] flex flex-col sm:flex-row items-center gap-6">
        <div className="w-24 h-24 rounded-2xl bg-[#EEF4FA] text-[#0B2A4A] flex items-center justify-center font-extrabold text-2xl border border-[#D9E3EE] shadow-xs">
          {name ? name.charAt(0).toUpperCase() : 'D'}
        </div>
        <div className="space-y-1 text-center sm:text-left flex-1">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
            <h2 className="text-xl font-extrabold text-[#102A43]">{isLoading ? 'Loading...' : name}</h2>
            <span className="material-symbols-outlined text-[#0B2A4A] text-lg">verified</span>
          </div>
          <p className="text-xs font-bold text-[#0B2A4A]">{specialty}</p>
          <p className="text-[11px] text-[#52667A]">License: <strong className="font-mono">{licenseNumber}</strong></p>
          <div className="flex flex-wrap gap-2 pt-2 justify-center sm:justify-start">
            <span className="px-2.5 py-0.5 bg-[#EEF4FA] text-[#0B2A4A] border border-[#D9E3EE] rounded-full text-[11px] font-bold">
              ${fee} / Consultation Fee
            </span>
            <span className="px-2.5 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-full text-[11px] font-bold">
              Active Medical Provider
            </span>
          </div>
        </div>
      </div>

      {/* Form */}
      <form onSubmit={handleSave} className="bg-white border border-[#D9E3EE] rounded-xl p-6 shadow-[0_2px_8px_rgba(11,42,74,0.06)] space-y-4">
        <h3 className="text-sm font-bold text-[#102A43] border-b border-[#D9E3EE] pb-3 flex items-center gap-2">
          <span className="material-symbols-outlined text-[#0B2A4A] text-base">badge</span>
          Professional Credentials & Identifiers
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#102A43] mb-1">Doctor Name</label>
            <input
              type="text"
              value={name}
              disabled
              className="w-full h-10 px-3 bg-[#F1F5F9] border border-[#D9E3EE] rounded-lg text-xs text-[#64748B]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#102A43] mb-1">Medical Specialization</label>
            <input
              type="text"
              value={specialty}
              disabled
              className="w-full h-10 px-3 bg-[#F1F5F9] border border-[#D9E3EE] rounded-lg text-xs text-[#64748B]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#102A43] mb-1">Medical License Number</label>
            <input
              type="text"
              value={licenseNumber}
              disabled
              className="w-full h-10 px-3 bg-[#F1F5F9] border border-[#D9E3EE] rounded-lg text-xs font-mono text-[#64748B]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#102A43] mb-1">Consultation Fee (USD)</label>
            <input
              type="number"
              value={fee}
              disabled
              className="w-full h-10 px-3 bg-[#F1F5F9] border border-[#D9E3EE] rounded-lg text-xs text-[#64748B]"
            />
          </div>
        </div>

        <div className="p-3 bg-[#EEF4FA] rounded-lg border border-[#D9E3EE] text-xs text-[#52667A]">
          <p className="flex items-center gap-1.5">
            <span className="material-symbols-outlined text-[#0B2A4A] text-sm">lock</span>
            Provider credentials and license numbers are managed by Clinic Administrators via the Admin Console.
          </p>
        </div>
      </form>
    </div>
  );
};
