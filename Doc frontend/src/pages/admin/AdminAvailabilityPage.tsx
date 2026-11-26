import React, { useState, useEffect } from 'react';
import { DoctorService } from '../../services/doctorService';
import { DoctorResponse, DoctorAvailabilityResponse } from '../../types';

export const AdminAvailabilityPage: React.FC = () => {
  const [doctors, setDoctors] = useState<DoctorResponse[]>([]);
  const [availabilities, setAvailabilities] = useState<DoctorAvailabilityResponse[]>([]);
  const [selectedDoctorId, setSelectedDoctorId] = useState<string>('');
  const [dayOfWeek, setDayOfWeek] = useState<number>(1);
  const [startTime, setStartTime] = useState('09:00:00');
  const [endTime, setEndTime] = useState('17:00:00');
  const [slotDuration, setSlotDuration] = useState('15');
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const dayNames = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

  const loadData = async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const [docs, avails] = await Promise.all([
        DoctorService.listDoctors(),
        DoctorService.listAllAvailabilities(),
      ]);
      setDoctors(docs);
      setAvailabilities(avails);
      if (docs.length > 0 && !selectedDoctorId) {
        setSelectedDoctorId(docs[0].id);
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to load doctor availability.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleAddSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    const doc = doctors.find((d) => d.id === selectedDoctorId);
    if (!doc) return;

    try {
      await DoctorService.setAvailability({
        doctor_id: doc.id,
        clinic_id: doc.clinic_id,
        day_of_week: Number(dayOfWeek),
        start_time: startTime.includes(':') && startTime.split(':').length === 2 ? `${startTime}:00` : startTime,
        end_time: endTime.includes(':') && endTime.split(':').length === 2 ? `${endTime}:00` : endTime,
        slot_duration_minutes: Number(slotDuration),
      });
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3000);
      await loadData();
    } catch (err: any) {
      alert(err.message || 'Failed to save availability slot.');
    }
  };

  return (
    <div className="space-y-6 antialiased">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#102A43]">Provider Scheduling & Rostering</h1>
          <p className="text-xs text-[#52667A] mt-1">
            Configure weekly clinic shift days, active consultation slots, and default appointment durations.
          </p>
        </div>
      </div>

      {savedSuccess && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-bold text-emerald-900 flex items-center gap-2">
          <span className="material-symbols-outlined text-sm">check_circle</span>
          Clinic availability slot registered and published to PostgreSQL!
        </div>
      )}

      {errorMessage && (
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 text-xs text-rose-800 flex items-center gap-2">
          <span className="material-symbols-outlined text-rose-600">error</span>
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Add Availability Slot Card */}
      <div className="bg-white border border-[#D9E3EE] rounded-xl p-6 shadow-[0_2px_8px_rgba(11,42,74,0.06)] space-y-4">
        <h3 className="font-bold text-sm text-[#102A43] border-b border-[#D9E3EE] pb-3 flex items-center gap-2">
          <span className="material-symbols-outlined text-[#0B2A4A] text-base">schedule</span>
          Add Doctor Working Availability Slot
        </h3>

        <form onSubmit={handleAddSlot} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end">
          <div>
            <label className="block text-xs font-semibold text-[#102A43] mb-1">Doctor</label>
            <select
              value={selectedDoctorId}
              onChange={(e) => setSelectedDoctorId(e.target.value)}
              className="w-full h-10 px-3 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg text-xs font-semibold text-[#102A43]"
            >
              {doctors.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.full_name} ({d.specialization})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#102A43] mb-1">Day of Week</label>
            <select
              value={dayOfWeek}
              onChange={(e) => setDayOfWeek(Number(e.target.value))}
              className="w-full h-10 px-3 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg text-xs font-semibold text-[#102A43]"
            >
              {dayNames.map((name, idx) => (
                <option key={name} value={idx}>{name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#102A43] mb-1">Start & End Time</label>
            <div className="flex gap-1 items-center">
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full h-10 px-2 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg text-xs"
              />
              <span className="text-xs text-[#52667A]">-</span>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full h-10 px-2 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#102A43] mb-1">Slot Duration</label>
            <select
              value={slotDuration}
              onChange={(e) => setSlotDuration(e.target.value)}
              className="w-full h-10 px-3 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg text-xs font-semibold text-[#102A43]"
            >
              <option value="15">15 Minutes</option>
              <option value="20">20 Minutes</option>
              <option value="30">30 Minutes</option>
            </select>
          </div>

          <div>
            <button
              type="submit"
              className="w-full h-10 bg-[#0B2A4A] text-white font-bold text-xs rounded-lg hover:bg-[#123B63] transition-colors shadow-xs cursor-pointer flex items-center justify-center gap-1"
            >
              <span className="material-symbols-outlined text-sm">add_task</span>
              Register Slot
            </button>
          </div>
        </form>
      </div>

      {/* Doctor Availability Matrix */}
      <div className="bg-white border border-[#D9E3EE] rounded-xl overflow-hidden shadow-[0_2px_8px_rgba(11,42,74,0.06)]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#EEF4FA] text-[#102A43] uppercase text-[10px] font-extrabold border-b border-[#D9E3EE]">
              <tr>
                <th className="px-4 py-3">Doctor ID</th>
                <th className="px-4 py-3">Day of Week</th>
                <th className="px-4 py-3">Hours Window</th>
                <th className="px-4 py-3">Slot Duration</th>
                <th className="px-4 py-3">Clinic Facility</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D9E3EE]">
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-xs text-[#52667A]">
                    Loading schedules from PostgreSQL...
                  </td>
                </tr>
              ) : availabilities.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-xs text-[#52667A]">
                    No availability slots registered. Use the form above to add schedules.
                  </td>
                </tr>
              ) : (
                availabilities.map((av) => {
                  const doc = doctors.find((d) => d.id === av.doctor_id);
                  return (
                    <tr key={av.id} className="hover:bg-[#F8FAFC]">
                      <td className="px-4 py-3">
                        <div className="font-bold text-[#102A43]">{doc ? doc.full_name : av.doctor_id.slice(0, 8)}</div>
                        <div className="text-[10px] font-mono text-[#52667A]">{av.doctor_id}</div>
                      </td>
                      <td className="px-4 py-3 font-semibold text-[#0B2A4A]">{dayNames[av.day_of_week] || `Day ${av.day_of_week}`}</td>
                      <td className="px-4 py-3 font-mono text-[#52667A]">{av.start_time} - {av.end_time}</td>
                      <td className="px-4 py-3">{av.slot_duration_minutes} Mins</td>
                      <td className="px-4 py-3 font-mono text-[#52667A] text-[11px]">{av.clinic_id.slice(0, 8)}...</td>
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
