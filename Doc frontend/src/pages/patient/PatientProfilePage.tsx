import React, { useState, useEffect } from 'react';
import { PatientService } from '../../services/patientService';
import { PatientResponse } from '../../types';

export const PatientProfilePage: React.FC = () => {
  const [profile, setProfile] = useState<PatientResponse | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [bloodGroup, setBloodGroup] = useState('');
  const [emergencyName, setEmergencyName] = useState('');
  const [emergencyPhone, setEmergencyPhone] = useState('');
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadProfile = async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const data = await PatientService.getMyProfile();
      setProfile(data);
      setName(data.full_name || '');
      setPhone(data.phone || '');
      setBloodGroup(data.blood_group || '');
      setEmergencyName(data.emergency_contact_name || '');
      setEmergencyPhone(data.emergency_contact_phone || '');
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to load profile.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadProfile();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    try {
      const updated = await PatientService.updateMyProfile({
        full_name: name.trim(),
        phone: phone.trim() || undefined,
        blood_group: bloodGroup.trim() || undefined,
        emergency_contact_name: emergencyName.trim() || undefined,
        emergency_contact_phone: emergencyPhone.trim() || undefined,
      });
      setProfile(updated);
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3000);
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to update profile.');
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto antialiased">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-extrabold text-[#102A43]">Patient Profile & Health Details</h1>
        <p className="text-xs text-[#52667A] mt-1">
          Manage your personal demographics, health identifiers, and emergency contact details.
        </p>
      </div>

      {savedSuccess && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-bold text-emerald-900 flex items-center gap-2">
          <span className="material-symbols-outlined text-sm">check_circle</span>
          Profile updated successfully in PostgreSQL database!
        </div>
      )}

      {errorMessage && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-xs font-bold text-rose-800 flex items-center gap-2">
          <span className="material-symbols-outlined text-sm">error</span>
          {errorMessage}
        </div>
      )}

      {/* Profile Overview Card */}
      <div className="bg-white border border-[#D9E3EE] rounded-xl p-6 shadow-[0_2px_8px_rgba(11,42,74,0.06)] flex flex-col sm:flex-row items-center gap-6">
        <div className="w-20 h-20 rounded-2xl bg-[#EEF4FA] text-[#0B2A4A] flex items-center justify-center font-extrabold text-2xl border border-[#D9E3EE] shadow-xs">
          {name ? name.charAt(0).toUpperCase() : 'P'}
        </div>
        <div className="space-y-1 text-center sm:text-left flex-1">
          <h2 className="text-xl font-extrabold text-[#102A43]">{isLoading ? 'Loading...' : name || 'Patient Profile'}</h2>
          <p className="text-xs text-[#52667A]">Patient ID (UUID): <strong className="text-[#0B2A4A] font-mono">{profile?.id || '...'}</strong></p>
          <div className="flex flex-wrap gap-2 pt-2 justify-center sm:justify-start">
            <span className="px-2.5 py-0.5 bg-[#EEF4FA] text-[#0B2A4A] border border-[#D9E3EE] rounded-full text-[11px] font-bold">
              Blood Group: {bloodGroup || 'Not specified'}
            </span>
            <span className="px-2.5 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-full text-[11px] font-bold">
              Verified Patient
            </span>
          </div>
        </div>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* Personal Demographics */}
        <div className="bg-white border border-[#D9E3EE] rounded-xl p-6 shadow-[0_2px_8px_rgba(11,42,74,0.06)] space-y-4">
          <h3 className="text-sm font-bold text-[#102A43] border-b border-[#D9E3EE] pb-3 flex items-center gap-2">
            <span className="material-symbols-outlined text-[#0B2A4A] text-base">person</span>
            Personal & Contact Demographics
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#102A43] mb-1">Full Legal Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="w-full h-10 px-3 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg text-xs text-[#102A43] focus:ring-1 focus:ring-[#0B2A4A]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#102A43] mb-1">Date of Birth</label>
              <input
                type="text"
                disabled
                value={profile?.dob || 'Not set'}
                className="w-full h-10 px-3 bg-[#F1F5F9] border border-[#D9E3EE] rounded-lg text-xs text-[#64748B]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#102A43] mb-1">Contact Phone</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+1 (555) 000-0000"
                className="w-full h-10 px-3 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg text-xs text-[#102A43] focus:ring-1 focus:ring-[#0B2A4A]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#102A43] mb-1">Blood Group</label>
              <select
                value={bloodGroup}
                onChange={(e) => setBloodGroup(e.target.value)}
                className="w-full h-10 px-3 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg text-xs text-[#102A43] focus:ring-1 focus:ring-[#0B2A4A]"
              >
                <option value="">Select Blood Group</option>
                <option value="A+">A+</option>
                <option value="A-">A-</option>
                <option value="B+">B+</option>
                <option value="B-">B-</option>
                <option value="AB+">AB+</option>
                <option value="AB-">AB-</option>
                <option value="O+">O+</option>
                <option value="O-">O-</option>
              </select>
            </div>
          </div>
        </div>

        {/* Emergency Contact */}
        <div className="bg-white border border-[#D9E3EE] rounded-xl p-6 shadow-[0_2px_8px_rgba(11,42,74,0.06)] space-y-4">
          <h3 className="text-sm font-bold text-[#102A43] border-b border-[#D9E3EE] pb-3 flex items-center gap-2">
            <span className="material-symbols-outlined text-[#0B2A4A] text-base">contact_emergency</span>
            Emergency Contact Information
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#102A43] mb-1">Emergency Contact Name</label>
              <input
                type="text"
                value={emergencyName}
                onChange={(e) => setEmergencyName(e.target.value)}
                placeholder="e.g. Maria Rivera"
                className="w-full h-10 px-3 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg text-xs text-[#102A43]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#102A43] mb-1">Emergency Contact Phone</label>
              <input
                type="tel"
                value={emergencyPhone}
                onChange={(e) => setEmergencyPhone(e.target.value)}
                placeholder="+1 (555) 987-6543"
                className="w-full h-10 px-3 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg text-xs text-[#102A43]"
              />
            </div>
          </div>
        </div>

        {/* Save Button */}
        <div className="flex justify-end gap-3">
          <button
            type="submit"
            disabled={isLoading}
            className="px-6 py-2.5 bg-[#0B2A4A] text-white font-bold text-xs rounded-lg hover:bg-[#123B63] transition-colors shadow-xs cursor-pointer disabled:opacity-50"
          >
            Save Demographics
          </button>
        </div>
      </form>
    </div>
  );
};
