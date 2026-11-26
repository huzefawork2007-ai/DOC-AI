import React, { useState, useEffect } from 'react';
import { ClinicService } from '../../services/clinicService';
import { StaffResponse, ClinicResponse, DepartmentResponse } from '../../types';

export const AdminStaffPage: React.FC = () => {
  const [staffList, setStaffList] = useState<StaffResponse[]>([]);
  const [clinics, setClinics] = useState<ClinicResponse[]>([]);
  const [departments, setDepartments] = useState<DepartmentResponse[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [clinicId, setClinicId] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [userId, setUserId] = useState('');
  const [fullName, setFullName] = useState('');
  const [employeeId, setEmployeeId] = useState('EMP-');

  const loadData = async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const [allStaff, allClinics, allDepts] = await Promise.all([
        ClinicService.listStaff(),
        ClinicService.listClinics(),
        ClinicService.listDepartments(),
      ]);
      setStaffList(allStaff);
      setClinics(allClinics);
      setDepartments(allDepts);
      if (allClinics.length > 0 && !clinicId) setClinicId(allClinics[0].id);
      if (allDepts.length > 0 && !departmentId) setDepartmentId(allDepts[0].id);
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to load clinic staff.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const filtered = staffList.filter(
    (s) =>
      s.full_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.employee_id.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !clinicId || !userId.trim()) return;

    try {
      await ClinicService.createStaff({
        user_id: userId.trim(),
        clinic_id: clinicId,
        department_id: departmentId || undefined,
        full_name: fullName.trim(),
        employee_id: employeeId.trim(),
      });
      setModalOpen(false);
      setFullName('');
      setUserId('');
      await loadData();
    } catch (err: any) {
      alert(err.message || 'Failed to register staff profile.');
    }
  };

  return (
    <div className="space-y-6 antialiased">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#102A43]">Clinic Staff Administration</h1>
          <p className="text-xs text-[#52667A] mt-1">
            Manage front desk receptionists, triage staff, and operational employees across clinics.
          </p>
        </div>
        <button
          onClick={() => setModalOpen(true)}
          className="px-4 py-2 bg-[#0B2A4A] text-white font-bold text-xs rounded-lg hover:bg-[#123B63] transition-colors shadow-xs flex items-center gap-1.5 cursor-pointer"
        >
          <span className="material-symbols-outlined text-sm">badge</span>
          Add Staff Member
        </button>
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
            placeholder="Search staff members by name or employee ID..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full h-10 pl-9 pr-3 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg text-xs text-[#102A43] focus:ring-1 focus:ring-[#0B2A4A]"
          />
        </div>
      </div>

      {/* Staff Table */}
      <div className="bg-white border border-[#D9E3EE] rounded-xl overflow-hidden shadow-[0_2px_8px_rgba(11,42,74,0.06)]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#EEF4FA] text-[#102A43] uppercase text-[10px] font-extrabold border-b border-[#D9E3EE]">
              <tr>
                <th className="px-4 py-3">Staff Employee</th>
                <th className="px-4 py-3">Employee ID</th>
                <th className="px-4 py-3">Clinic ID</th>
                <th className="px-4 py-3">Department ID</th>
                <th className="px-4 py-3">Registered Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D9E3EE]">
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-xs text-[#52667A]">
                    Loading staff records from database...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-xs text-[#52667A]">
                    No staff records found matching query.
                  </td>
                </tr>
              ) : (
                filtered.map((s) => (
                  <tr key={s.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-4 py-3">
                      <div className="font-bold text-[#102A43]">{s.full_name}</div>
                      <div className="text-[10px] font-mono text-[#52667A]">User ID: {s.user_id.slice(0, 8)}...</div>
                    </td>
                    <td className="px-4 py-3 font-mono font-semibold text-[#0B2A4A]">{s.employee_id}</td>
                    <td className="px-4 py-3 font-mono text-[#52667A]">{s.clinic_id.slice(0, 8)}...</td>
                    <td className="px-4 py-3 font-mono text-[#52667A]">{s.department_id ? `${s.department_id.slice(0, 8)}...` : 'General'}</td>
                    <td className="px-4 py-3 text-[#52667A]">
                      {new Date(s.created_at).toLocaleDateString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Staff Modal */}
      {modalOpen && (
        <div className="fixed inset-0 bg-[#071D33]/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#D9E3EE] rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex justify-between items-center border-b border-[#D9E3EE] pb-3">
              <h3 className="font-bold text-base text-[#102A43]">Add Clinic Staff Profile</h3>
              <button
                onClick={() => setModalOpen(false)}
                className="p-1 rounded-full hover:bg-[#EEF4FA] text-[#52667A]"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <form onSubmit={handleAddStaff} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#102A43] mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. David Miller"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full h-10 px-3 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg text-xs text-[#102A43]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#102A43] mb-1">Associated User UUID</label>
                <input
                  type="text"
                  required
                  placeholder="Paste User ID UUID"
                  value={userId}
                  onChange={(e) => setUserId(e.target.value)}
                  className="w-full h-10 px-3 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg text-xs font-mono text-[#102A43]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#102A43] mb-1">Employee ID Code</label>
                <input
                  type="text"
                  required
                  value={employeeId}
                  onChange={(e) => setEmployeeId(e.target.value)}
                  className="w-full h-10 px-3 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg text-xs text-[#102A43]"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#102A43] mb-1">Clinic Facility</label>
                  <select
                    value={clinicId}
                    onChange={(e) => setClinicId(e.target.value)}
                    className="w-full h-10 px-3 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg text-xs font-semibold text-[#102A43]"
                  >
                    {clinics.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#102A43] mb-1">Department (Optional)</label>
                  <select
                    value={departmentId}
                    onChange={(e) => setDepartmentId(e.target.value)}
                    className="w-full h-10 px-3 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg text-xs font-semibold text-[#102A43]"
                  >
                    <option value="">General Facility</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>{d.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="pt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="flex-1 py-2.5 bg-[#EEF4FA] text-[#0B2A4A] font-bold text-xs rounded-lg hover:bg-[#D9E3EE] transition-colors border border-[#D9E3EE]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 bg-[#0B2A4A] text-white font-bold text-xs rounded-lg hover:bg-[#123B63] transition-colors shadow-xs"
                >
                  Save Staff Profile
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
