import React, { useState, useEffect } from 'react';
import { ClinicService } from '../../services/clinicService';
import { DepartmentResponse, ClinicResponse } from '../../types';

export const AdminDepartmentsPage: React.FC = () => {
  const [departments, setDepartments] = useState<DepartmentResponse[]>([]);
  const [clinics, setClinics] = useState<ClinicResponse[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [clinicId, setClinicId] = useState('');
  const [name, setName] = useState('');
  const [code, setCode] = useState('');

  const loadData = async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const [allClinics, allDepts] = await Promise.all([
        ClinicService.listClinics(),
        ClinicService.listDepartments(),
      ]);
      setClinics(allClinics);
      setDepartments(allDepts);
      if (allClinics.length > 0 && !clinicId) {
        setClinicId(allClinics[0].id);
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to load clinical departments.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleAddDept = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !clinicId) return;

    try {
      await ClinicService.createDepartment({
        clinic_id: clinicId,
        name: name.trim(),
        code: code.trim().toUpperCase() || name.substring(0, 4).toUpperCase(),
      });
      setModalOpen(false);
      setName('');
      setCode('');
      await loadData();
    } catch (err: any) {
      alert(err.message || 'Failed to create department.');
    }
  };

  return (
    <div className="space-y-6 antialiased">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#102A43]">Clinical Departments</h1>
          <p className="text-xs text-[#52667A] mt-1">
            Configure clinical units, departmental codes, and hospital facility allocations.
          </p>
        </div>
        <button
          onClick={() => setModalOpen(true)}
          className="px-4 py-2 bg-[#0B2A4A] text-white font-bold text-xs rounded-lg hover:bg-[#123B63] transition-colors shadow-xs flex items-center gap-1.5 cursor-pointer"
        >
          <span className="material-symbols-outlined text-sm">domain_add</span>
          Add Department
        </button>
      </div>

      {/* Error Alert */}
      {errorMessage && (
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 text-xs text-rose-800 flex items-center gap-2">
          <span className="material-symbols-outlined text-rose-600">error</span>
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Departments Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {isLoading ? (
          <div className="col-span-full py-12 text-center text-xs text-[#52667A]">
            Loading departments from PostgreSQL database...
          </div>
        ) : departments.length === 0 ? (
          <div className="col-span-full py-12 text-center text-xs text-[#52667A]">
            No clinical departments registered yet.
          </div>
        ) : (
          departments.map((dept) => (
            <div
              key={dept.id}
              className="bg-white border border-[#D9E3EE] rounded-xl p-5 shadow-[0_2px_8px_rgba(11,42,74,0.06)] flex flex-col justify-between"
            >
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <span className="token-badge">{dept.code}</span>
                  <span className="bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase">
                    {dept.is_active ? 'Active' : 'Inactive'}
                  </span>
                </div>
                <h3 className="font-extrabold text-base text-[#102A43]">{dept.name}</h3>
                <p className="text-xs text-[#52667A] font-mono">
                  Clinic ID: {dept.clinic_id.slice(0, 8)}...
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-[#D9E3EE] flex justify-between items-center text-xs">
                <span className="text-[#52667A]">Created:</span>
                <span className="font-medium text-[#102A43]">
                  {new Date(dept.created_at).toLocaleDateString()}
                </span>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Modal */}
      {modalOpen && (
        <div className="fixed inset-0 bg-[#071D33]/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#D9E3EE] rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex justify-between items-center border-b border-[#D9E3EE] pb-3">
              <h3 className="font-bold text-base text-[#102A43]">Add Clinical Department</h3>
              <button
                onClick={() => setModalOpen(false)}
                className="p-1 rounded-full hover:bg-[#EEF4FA] text-[#52667A]"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <form onSubmit={handleAddDept} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#102A43] mb-1">Target Clinic Facility</label>
                <select
                  value={clinicId}
                  onChange={(e) => setClinicId(e.target.value)}
                  className="w-full h-10 px-3 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg text-xs font-semibold text-[#102A43]"
                >
                  {clinics.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#102A43] mb-1">Department Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Ophthalmology"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full h-10 px-3 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg text-xs text-[#102A43]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#102A43] mb-1">Code / Prefix</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. OPHTH"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  className="w-full h-10 px-3 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg text-xs text-[#102A43]"
                />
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
                  Create Department
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
