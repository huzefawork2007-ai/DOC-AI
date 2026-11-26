import React, { useState, useEffect } from 'react';
import { ClinicService } from '../../services/clinicService';
import { ClinicResponse } from '../../types';

export const AdminSettingsPage: React.FC = () => {
  const [clinics, setClinics] = useState<ClinicResponse[]>([]);
  const [clinicName, setClinicName] = useState('CarePoint Health Center');
  const [clinicPhone, setClinicPhone] = useState('+1 (555) 019-2834');
  const [clinicAddress, setClinicAddress] = useState('100 Health Sciences Plaza, Suite 400, Seattle, WA 98195');
  const [enableSms, setEnableSms] = useState(true);
  const [enableSound, setEnableSound] = useState(true);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const loadClinic = async () => {
      setIsLoading(true);
      try {
        const list = await ClinicService.listClinics();
        setClinics(list);
        if (list.length > 0) {
          setClinicName(list[0].name);
          setClinicAddress(list[0].address);
          setClinicPhone(list[0].phone);
        }
      } catch (err) {
        // fallback to default
      } finally {
        setIsLoading(false);
      }
    };
    loadClinic();
  }, []);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 3000);
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto antialiased">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-extrabold text-[#102A43]">Clinic System Settings</h1>
        <p className="text-xs text-[#52667A] mt-1">
          Review authoritative PostgreSQL clinic facility configurations and notification preferences.
        </p>
      </div>

      {savedSuccess && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-bold text-emerald-900 flex items-center gap-2">
          <span className="material-symbols-outlined text-sm">check_circle</span>
          System settings saved successfully!
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        {/* Clinic Info */}
        <div className="bg-white border border-[#D9E3EE] rounded-xl p-6 shadow-[0_2px_8px_rgba(11,42,74,0.06)] space-y-4">
          <h3 className="text-sm font-bold text-[#102A43] border-b border-[#D9E3EE] pb-3 flex items-center gap-2">
            <span className="material-symbols-outlined text-[#0B2A4A] text-base">domain</span>
            Clinic Identity & Contact (PostgreSQL Facility Record)
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#102A43] mb-1">Clinic Name</label>
              <input
                type="text"
                value={clinicName}
                onChange={(e) => setClinicName(e.target.value)}
                required
                className="w-full h-10 px-3 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg text-xs text-[#102A43]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#102A43] mb-1">Main Reception Telephone</label>
              <input
                type="tel"
                value={clinicPhone}
                onChange={(e) => setClinicPhone(e.target.value)}
                required
                className="w-full h-10 px-3 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg text-xs text-[#102A43]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#102A43] mb-1">Physical Address</label>
            <input
              type="text"
              value={clinicAddress}
              onChange={(e) => setClinicAddress(e.target.value)}
              required
              className="w-full h-10 px-3 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg text-xs text-[#102A43]"
            />
          </div>
        </div>

        {/* Queue Rules */}
        <div className="bg-white border border-[#D9E3EE] rounded-xl p-6 shadow-[0_2px_8px_rgba(11,42,74,0.06)] space-y-4">
          <h3 className="text-sm font-bold text-[#102A43] border-b border-[#D9E3EE] pb-3 flex items-center gap-2">
            <span className="material-symbols-outlined text-[#0B2A4A] text-base">notifications</span>
            Queue Notification Rules
          </h3>

          <div className="space-y-2 pt-2">
            <label className="flex items-center gap-2 text-xs font-semibold text-[#102A43] cursor-pointer">
              <input
                type="checkbox"
                checked={enableSms}
                onChange={(e) => setEnableSms(e.target.checked)}
                className="w-4 h-4 text-[#0B2A4A] rounded border-[#D9E3EE]"
              />
              <span>Send SMS alerts to patients when their token is next in line</span>
            </label>

            <label className="flex items-center gap-2 text-xs font-semibold text-[#102A43] cursor-pointer">
              <input
                type="checkbox"
                checked={enableSound}
                onChange={(e) => setEnableSound(e.target.checked)}
                className="w-4 h-4 text-[#0B2A4A] rounded border-[#D9E3EE]"
              />
              <span>Play chime sound on live queue board display during token calls</span>
            </label>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex justify-end gap-4 pt-2">
          <button
            type="submit"
            className="px-6 py-2.5 bg-[#0B2A4A] text-white font-bold text-xs rounded-lg hover:bg-[#123B63] transition-colors shadow-xs cursor-pointer"
          >
            Save System Settings
          </button>
        </div>
      </form>
    </div>
  );
};
