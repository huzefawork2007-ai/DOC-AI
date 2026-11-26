import React, { useState, useEffect } from 'react';
import { PatientService } from '../../services/patientService';
import { PatientResponse } from '../../types';

export const StaffPatientsPage: React.FC = () => {
  const [patients, setPatients] = useState<PatientResponse[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadPatients = async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const data = await PatientService.listPatients();
      setPatients(data);
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to load patient records.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadPatients();
  }, []);

  const filtered = patients.filter(
    (p) =>
      p.full_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.phone?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.id.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6 antialiased">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#102A43]">Patient Registry & Records</h1>
          <p className="text-xs text-[#52667A] mt-1">
            Authoritative PostgreSQL medical patient records, demographics, and clinical identifiers.
          </p>
        </div>
      </div>

      {/* Error Alert */}
      {errorMessage && (
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 text-xs text-rose-800 flex items-center gap-2">
          <span className="material-symbols-outlined text-rose-600">error</span>
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Search Input */}
      <div className="bg-white p-4 rounded-xl border border-[#D9E3EE] shadow-[0_2px_8px_rgba(11,42,74,0.06)]">
        <div className="relative">
          <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-[#718096] text-sm">
            search
          </span>
          <input
            type="text"
            placeholder="Search patient by full name, phone number, or UUID..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full h-10 pl-9 pr-3 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg text-xs text-[#102A43] focus:ring-1 focus:ring-[#0B2A4A]"
          />
        </div>
      </div>

      {/* Patients Table */}
      <div className="bg-white border border-[#D9E3EE] rounded-xl overflow-hidden shadow-[0_2px_8px_rgba(11,42,74,0.06)]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#EEF4FA] text-[#102A43] uppercase text-[10px] font-extrabold border-b border-[#D9E3EE]">
              <tr>
                <th className="px-4 py-3">Patient Name</th>
                <th className="px-4 py-3">DOB & Gender</th>
                <th className="px-4 py-3">Contact Details</th>
                <th className="px-4 py-3">Blood Group</th>
                <th className="px-4 py-3">Emergency Contact</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D9E3EE]">
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-xs text-[#52667A]">
                    Loading patient records from PostgreSQL database...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-xs text-[#52667A]">
                    No patient records found matching query.
                  </td>
                </tr>
              ) : (
                filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-4 py-3 font-bold text-[#102A43]">{p.full_name}</td>
                    <td className="px-4 py-3 text-[#52667A]">
                      {p.dob || 'N/A'} ({p.gender || 'Unspecified'})
                    </td>
                    <td className="px-4 py-3 text-[#52667A]">
                      <div>{p.phone || 'No phone'}</div>
                    </td>
                    <td className="px-4 py-3 text-[#102A43] font-semibold">{p.blood_group || 'N/A'}</td>
                    <td className="px-4 py-3 text-[#52667A]">
                      {p.emergency_contact_name ? (
                        <div>
                          <div className="font-semibold text-[#102A43]">{p.emergency_contact_name}</div>
                          <div className="text-[11px]">{p.emergency_contact_phone}</div>
                        </div>
                      ) : (
                        <span className="text-[#52667A] text-[11px]">None listed</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
