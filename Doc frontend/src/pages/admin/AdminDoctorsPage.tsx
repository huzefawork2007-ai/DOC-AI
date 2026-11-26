import React, { useState, useEffect } from 'react';
import { DoctorService } from '../../services/doctorService';
import { ClinicService } from '../../services/clinicService';
import { DoctorResponse, ClinicResponse, DepartmentResponse, UserResponse } from '../../types';

export const AdminDoctorsPage: React.FC = () => {
  const [doctors, setDoctors] = useState<DoctorResponse[]>([]);
  const [clinics, setClinics] = useState<ClinicResponse[]>([]);
  const [departments, setDepartments] = useState<DepartmentResponse[]>([]);
  const [unassignedUsers, setUnassignedUsers] = useState<UserResponse[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Form State
  const [accountMode, setAccountMode] = useState<'new' | 'existing'>('new');
  const [doctorEmail, setDoctorEmail] = useState('');
  const [doctorPassword, setDoctorPassword] = useState('');
  const [selectedUserId, setSelectedUserId] = useState('');
  const [clinicId, setClinicId] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [fullName, setFullName] = useState('');
  const [licenseNumber, setLicenseNumber] = useState('LIC-');
  const [specialization, setSpecialization] = useState('General Medicine');
  const [fee, setFee] = useState(100);

  const loadData = async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const [allDocs, allClinics, allDepts, unassigned] = await Promise.all([
        DoctorService.listDoctors(),
        ClinicService.listClinics(),
        ClinicService.listDepartments(),
        DoctorService.listUnassignedDoctorUsers().catch(() => [] as UserResponse[]),
      ]);
      setDoctors(allDocs);
      setClinics(allClinics);
      setDepartments(allDepts);
      setUnassignedUsers(unassigned);

      if (allClinics.length > 0 && !clinicId) {
        setClinicId(allClinics[0].id);
        const matchingDepts = allDepts.filter((d) => d.clinic_id === allClinics[0].id);
        if (matchingDepts.length > 0) {
          setDepartmentId(matchingDepts[0].id);
        } else if (allDepts.length > 0) {
          setDepartmentId(allDepts[0].id);
        }
      }
      if (unassigned.length > 0 && !selectedUserId) {
        setSelectedUserId(unassigned[0].id);
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to load doctors.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Filter departments by currently selected clinic
  const availableDepartments = departments.filter((d) => !clinicId || d.clinic_id === clinicId);

  const handleClinicChange = (selectedId: string) => {
    setClinicId(selectedId);
    const matching = departments.filter((d) => d.clinic_id === selectedId);
    if (matching.length > 0) {
      setDepartmentId(matching[0].id);
    } else {
      setDepartmentId('');
    }
  };

  const handleOpenModal = () => {
    setFormError(null);
    setDoctorEmail('');
    setDoctorPassword('');
    setFullName('');
    setLicenseNumber(`LIC-${Math.floor(1000 + Math.random() * 9000)}`);
    setSpecialization('General Medicine');
    setFee(120);
    setAccountMode('new');
    if (unassignedUsers.length > 0) {
      setSelectedUserId(unassignedUsers[0].id);
    }
    setModalOpen(true);
  };

  const filtered = doctors.filter(
    (d) =>
      d.full_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      d.specialization.toLowerCase().includes(searchTerm.toLowerCase()) ||
      d.license_number.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleAddDoctor = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!fullName.trim()) {
      setFormError('Please enter the doctor full name.');
      return;
    }
    if (!clinicId) {
      setFormError('Please select a valid clinic facility.');
      return;
    }
    if (!departmentId) {
      setFormError('Please select a department for this clinic.');
      return;
    }

    if (accountMode === 'new' && !doctorEmail.trim()) {
      setFormError('Please provide a doctor email address.');
      return;
    }
    if (accountMode === 'existing' && !selectedUserId) {
      setFormError('Please select an existing doctor user account.');
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        clinic_id: clinicId,
        department_id: departmentId,
        full_name: fullName.trim(),
        license_number: licenseNumber.trim(),
        specialization: specialization.trim(),
        consultation_fee: Number(fee),
        ...(accountMode === 'new'
          ? {
              email: doctorEmail.trim().toLowerCase(),
              password: doctorPassword.trim() || undefined,
            }
          : {
              user_id: selectedUserId,
            }),
      };

      await DoctorService.registerDoctor(payload);
      setModalOpen(false);
      await loadData();
    } catch (err: any) {
      setFormError(err.message || 'Failed to register doctor profile.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 antialiased">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#102A43]">Doctor Directory Management</h1>
          <p className="text-xs text-[#52667A] mt-1">
            Maintain PostgreSQL clinician practitioner records, license credentials, and fee schedules.
          </p>
        </div>
        <button
          onClick={handleOpenModal}
          className="px-4 py-2 bg-[#0B2A4A] text-white font-bold text-xs rounded-lg hover:bg-[#123B63] transition-colors shadow-xs flex items-center gap-1.5 cursor-pointer"
        >
          <span className="material-symbols-outlined text-sm">person_add</span>
          Add New Doctor
        </button>
      </div>

      {/* Error Alert */}
      {errorMessage && (
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 text-xs text-rose-800 flex items-center gap-2">
          <span className="material-symbols-outlined text-base text-rose-600">error</span>
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Search Filter */}
      <div className="bg-white border border-[#D9E3EE] rounded-xl p-4 shadow-xs flex items-center gap-3">
        <span className="material-symbols-outlined text-[#52667A] text-lg">search</span>
        <input
          type="text"
          placeholder="Filter doctors by name, license number, or specialization..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full bg-transparent text-xs text-[#102A43] focus:outline-none placeholder:text-[#52667A]"
        />
      </div>

      {/* Doctors Table */}
      <div className="bg-white border border-[#D9E3EE] rounded-xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-[#102A43]">
            <thead className="bg-[#F8FAFC] border-b border-[#D9E3EE] text-[#52667A] font-bold uppercase tracking-wider text-[10px]">
              <tr>
                <th className="px-5 py-3.5">Doctor Name</th>
                <th className="px-5 py-3.5">Specialization</th>
                <th className="px-5 py-3.5">License No.</th>
                <th className="px-5 py-3.5">Clinic Facility</th>
                <th className="px-5 py-3.5">Department</th>
                <th className="px-5 py-3.5">Consultation Fee</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D9E3EE]">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-[#52667A]">
                    Loading clinician directory...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-[#52667A]">
                    No doctor practitioner profiles found.
                  </td>
                </tr>
              ) : (
                filtered.map((d) => {
                  const clinicName = clinics.find((c) => c.id === d.clinic_id)?.name || 'Main Facility';
                  const deptName = departments.find((dept) => dept.id === d.department_id)?.name || 'General';

                  return (
                    <tr key={d.id} className="hover:bg-[#F8FAFC] transition-colors">
                      <td className="px-5 py-3.5 font-bold flex items-center gap-2 text-[#0B2A4A]">
                        <div className="w-7 h-7 rounded-full bg-[#EBF1F6] text-[#0B2A4A] flex items-center justify-center font-extrabold text-[11px]">
                          {d.full_name.charAt(0) || 'D'}
                        </div>
                        {d.full_name}
                      </td>
                      <td className="px-5 py-3.5">{d.specialization}</td>
                      <td className="px-5 py-3.5 font-mono text-[11px] text-[#52667A]">{d.license_number}</td>
                      <td className="px-5 py-3.5">{clinicName}</td>
                      <td className="px-5 py-3.5">
                        <span className="px-2 py-0.5 bg-[#EEF4FA] text-[#0B2A4A] rounded-full font-bold text-[10px]">
                          {deptName}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 font-bold text-emerald-700">${d.consultation_fee}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Doctor Modal */}
      {modalOpen && (
        <div className="fixed inset-0 bg-[#071D33]/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#D9E3EE] rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-[#D9E3EE] pb-3">
              <div>
                <h3 className="font-bold text-base text-[#102A43]">Add Healthcare Provider Profile</h3>
                <p className="text-[11px] text-[#52667A] mt-0.5">
                  Register a clinician profile and link to their login credentials.
                </p>
              </div>
              <button
                onClick={() => setModalOpen(false)}
                className="p-1 rounded-full hover:bg-[#EEF4FA] text-[#52667A] cursor-pointer"
              >
                <span className="material-symbols-outlined text-lg">close</span>
              </button>
            </div>

            {formError && (
              <div className="bg-rose-50 border border-rose-200 rounded-lg p-3 text-xs text-rose-800 flex items-center gap-2">
                <span className="material-symbols-outlined text-base text-rose-600">error</span>
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleAddDoctor} className="space-y-4">
              {/* Account Provisioning Mode Toggle */}
              <div>
                <label className="block text-xs font-semibold text-[#102A43] mb-1.5">Doctor Account Type</label>
                <div className="grid grid-cols-2 gap-2 bg-[#F8FAFC] p-1 border border-[#D9E3EE] rounded-lg">
                  <button
                    type="button"
                    onClick={() => setAccountMode('new')}
                    className={`py-1.5 text-xs font-bold rounded-md transition-all cursor-pointer ${
                      accountMode === 'new'
                        ? 'bg-[#0B2A4A] text-white shadow-xs'
                        : 'text-[#52667A] hover:text-[#102A43]'
                    }`}
                  >
                    Create New Account
                  </button>
                  <button
                    type="button"
                    onClick={() => setAccountMode('existing')}
                    disabled={unassignedUsers.length === 0}
                    className={`py-1.5 text-xs font-bold rounded-md transition-all cursor-pointer ${
                      accountMode === 'existing'
                        ? 'bg-[#0B2A4A] text-white shadow-xs'
                        : 'text-[#52667A] hover:text-[#102A43] disabled:opacity-50 disabled:cursor-not-allowed'
                    }`}
                  >
                    Existing User ({unassignedUsers.length})
                  </button>
                </div>
              </div>

              {accountMode === 'new' ? (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#102A43] mb-1">
                      Doctor Email <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="email"
                      required
                      placeholder="e.g. doctor.smith@carepoint.local"
                      value={doctorEmail}
                      onChange={(e) => setDoctorEmail(e.target.value)}
                      className="w-full h-10 px-3 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg text-xs text-[#102A43] focus:outline-none focus:border-[#0B2A4A]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#102A43] mb-1">
                      Initial Password <span className="text-[#52667A] font-normal">(optional, default: Doctor@12345)</span>
                    </label>
                    <input
                      type="password"
                      placeholder="Doctor@12345"
                      value={doctorPassword}
                      onChange={(e) => setDoctorPassword(e.target.value)}
                      className="w-full h-10 px-3 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg text-xs text-[#102A43] focus:outline-none focus:border-[#0B2A4A]"
                    />
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-semibold text-[#102A43] mb-1">
                    Select Unassigned Doctor Account <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={selectedUserId}
                    onChange={(e) => setSelectedUserId(e.target.value)}
                    className="w-full h-10 px-3 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg text-xs font-semibold text-[#102A43] focus:outline-none focus:border-[#0B2A4A]"
                  >
                    {unassignedUsers.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.email} ({u.role})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-[#102A43] mb-1">
                  Doctor Full Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Dr. Alice Smith"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full h-10 px-3 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg text-xs text-[#102A43] focus:outline-none focus:border-[#0B2A4A]"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#102A43] mb-1">
                    Clinic Facility <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={clinicId}
                    onChange={(e) => handleClinicChange(e.target.value)}
                    className="w-full h-10 px-3 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg text-xs font-semibold text-[#102A43] focus:outline-none focus:border-[#0B2A4A]"
                  >
                    {clinics.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#102A43] mb-1">
                    Department <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={departmentId}
                    onChange={(e) => setDepartmentId(e.target.value)}
                    className="w-full h-10 px-3 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg text-xs font-semibold text-[#102A43] focus:outline-none focus:border-[#0B2A4A]"
                  >
                    {availableDepartments.length === 0 ? (
                      <option value="">No departments available</option>
                    ) : (
                      availableDepartments.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name} ({d.code})
                        </option>
                      ))
                    )}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#102A43] mb-1">
                    Specialization <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Cardiology"
                    value={specialization}
                    onChange={(e) => setSpecialization(e.target.value)}
                    className="w-full h-10 px-3 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg text-xs text-[#102A43] focus:outline-none focus:border-[#0B2A4A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#102A43] mb-1">
                    License Number <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. LIC-4892"
                    value={licenseNumber}
                    onChange={(e) => setLicenseNumber(e.target.value)}
                    className="w-full h-10 px-3 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg text-xs text-[#102A43] focus:outline-none focus:border-[#0B2A4A]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#102A43] mb-1">
                  Consultation Fee ($) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="number"
                  required
                  min={0}
                  value={fee}
                  onChange={(e) => setFee(Number(e.target.value))}
                  className="w-full h-10 px-3 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg text-xs text-[#102A43] focus:outline-none focus:border-[#0B2A4A]"
                />
              </div>

              <div className="pt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="flex-1 py-2.5 bg-[#EEF4FA] text-[#0B2A4A] font-bold text-xs rounded-lg hover:bg-[#D9E3EE] transition-colors border border-[#D9E3EE] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex-1 py-2.5 bg-[#0B2A4A] text-white font-bold text-xs rounded-lg hover:bg-[#123B63] transition-colors shadow-xs cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5"
                >
                  {isSubmitting ? (
                    'Saving...'
                  ) : (
                    <>
                      <span className="material-symbols-outlined text-sm">check</span>
                      Save Doctor Profile
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
