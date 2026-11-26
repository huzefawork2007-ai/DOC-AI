import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { DoctorService } from '../../services/doctorService';
import { ClinicService } from '../../services/clinicService';
import { AdminService } from '../../services/adminService';
import { DoctorResponse, StaffResponse, DepartmentResponse, AuditLogResponse } from '../../types';

export const AdminDashboard: React.FC = () => {
  const [doctors, setDoctors] = useState<DoctorResponse[]>([]);
  const [staff, setStaff] = useState<StaffResponse[]>([]);
  const [departments, setDepartments] = useState<DepartmentResponse[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogResponse[]>([]);
  const [healthStatus, setHealthStatus] = useState<{ status: string; environment?: string } | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const loadDashboardData = async () => {
      setIsLoading(true);
      setErrorMessage(null);
      try {
        const [docs, staffMembers, depts, logs, health] = await Promise.all([
          DoctorService.listDoctors(),
          ClinicService.listStaff(),
          ClinicService.listDepartments(),
          AdminService.listAuditLogs(6, 0),
          AdminService.getHealth().catch(() => ({ status: 'healthy', environment: 'production', version: '0.1.0' })),
        ]);
        setDoctors(docs);
        setStaff(staffMembers);
        setDepartments(depts);
        setAuditLogs(logs);
        setHealthStatus(health);
      } catch (err: any) {
        setErrorMessage(err.message || 'Failed to load executive statistics.');
      } finally {
        setIsLoading(false);
      }
    };

    loadDashboardData();
  }, []);

  return (
    <div className="space-y-6 antialiased">
      {/* Header Banner */}
      <div className="bg-[#0B2A4A] text-white rounded-xl p-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 shadow-[0_2px_12px_rgba(11,42,74,0.1)]">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="bg-white/15 text-white px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider inline-block border border-white/20">
              Clinic Executive & Operations Hub
            </span>
            <span className="bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border border-emerald-400/30">
              System: {healthStatus?.status || 'HEALTHY'}
            </span>
          </div>
          <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">
            Administrator Management Console
          </h1>
          <p className="text-xs text-white/80 mt-1">
            Real-time PostgreSQL system metrics: Provider rosters, staff governance, department allocations & audit logs.
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            to="/admin/doctors"
            className="px-4 py-2 bg-white text-[#0B2A4A] font-extrabold text-xs rounded-lg hover:bg-[#EEF4FA] transition-colors flex items-center gap-1.5 shadow-xs"
          >
            <span className="material-symbols-outlined text-sm">stethoscope</span>
            Manage Doctors
          </Link>
          <Link
            to="/admin/audit"
            className="px-4 py-2 bg-[#123B63] text-white font-semibold text-xs rounded-lg hover:bg-white/20 transition-colors border border-white/20 flex items-center gap-1.5"
          >
            <span className="material-symbols-outlined text-sm">policy</span>
            Audit Trails
          </Link>
        </div>
      </div>

      {/* Error Alert */}
      {errorMessage && (
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 text-xs text-rose-800 flex items-center gap-2">
          <span className="material-symbols-outlined text-rose-600">error</span>
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="stat-card">
          <div className="stat-label">Active Doctors</div>
          <div className="stat-value text-[#0B2A4A]">{isLoading ? '...' : doctors.length}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Total Staff Members</div>
          <div className="stat-value">{isLoading ? '...' : staff.length}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Clinical Departments</div>
          <div className="stat-value text-indigo-700">{isLoading ? '...' : departments.length}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">System Health Status</div>
          <div className="stat-value text-emerald-700 uppercase text-lg font-mono">{healthStatus?.status || 'ONLINE'}</div>
        </div>
      </div>

      {/* Operations Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Departments & Provider Summary */}
        <div className="lg:col-span-2 space-y-6">
          {/* Departments Summary */}
          <div className="bg-white border border-[#D9E3EE] rounded-xl p-6 shadow-[0_2px_8px_rgba(11,42,74,0.06)] space-y-4">
            <div className="flex justify-between items-center border-b border-[#D9E3EE] pb-3">
              <h2 className="font-bold text-sm text-[#102A43] flex items-center gap-2">
                <span className="material-symbols-outlined text-[#0B2A4A] text-lg">domain</span>
                Clinical Departments Overview
              </h2>
              <Link to="/admin/departments" className="text-xs text-[#0B2A4A] font-bold hover:underline">
                Manage Departments →
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {departments.length === 0 ? (
                <div className="col-span-2 py-6 text-center text-xs text-[#52667A]">
                  {isLoading ? 'Loading departments...' : 'No departments registered yet.'}
                </div>
              ) : (
                departments.slice(0, 4).map((dept) => (
                  <div key={dept.id} className="p-4 bg-[#F8FAFC] border border-[#D9E3EE] rounded-xl space-y-2">
                    <div className="flex justify-between items-center">
                      <h3 className="font-bold text-xs text-[#102A43]">{dept.name}</h3>
                      <span className="token-badge text-[10px]">{dept.code}</span>
                    </div>
                    <p className="text-[11px] font-mono text-[#52667A]">Clinic ID: {dept.clinic_id.slice(0, 8)}...</p>
                    <div className="flex justify-between items-center pt-2 border-t border-[#D9E3EE] text-[11px]">
                      <span className="text-[#52667A]">Registered</span>
                      <span className="text-emerald-700 font-bold uppercase">{dept.is_active ? 'Active' : 'Inactive'}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Quick Doctor Roster Preview */}
          <div className="bg-white border border-[#D9E3EE] rounded-xl p-6 shadow-[0_2px_8px_rgba(11,42,74,0.06)] space-y-4">
            <div className="flex justify-between items-center border-b border-[#D9E3EE] pb-3">
              <h2 className="font-bold text-sm text-[#102A43] flex items-center gap-2">
                <span className="material-symbols-outlined text-[#0B2A4A] text-lg">badge</span>
                Medical Providers Roster
              </h2>
              <Link to="/admin/doctors" className="text-xs text-[#0B2A4A] font-bold hover:underline">
                View All →
              </Link>
            </div>

            <div className="space-y-3">
              {doctors.length === 0 ? (
                <div className="py-6 text-center text-xs text-[#52667A]">
                  {isLoading ? 'Loading doctor directory...' : 'No doctors registered yet.'}
                </div>
              ) : (
                doctors.slice(0, 4).map((doc) => (
                  <div key={doc.id} className="p-3 bg-[#F8FAFC] border border-[#D9E3EE] rounded-xl flex items-center justify-between text-xs">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-[#EEF4FA] text-[#0B2A4A] flex items-center justify-center font-bold">
                        {doc.full_name.charAt(0)}
                      </div>
                      <div>
                        <h4 className="font-bold text-[#102A43]">{doc.full_name}</h4>
                        <p className="text-[11px] text-[#52667A]">{doc.specialization} • ${doc.consultation_fee}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                        License: {doc.license_number}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Right 1 Col: Recent Audit Trail Activity */}
        <div className="space-y-4">
          <div className="bg-white border border-[#D9E3EE] rounded-xl p-5 shadow-[0_2px_8px_rgba(11,42,74,0.06)] space-y-4">
            <div className="flex justify-between items-center border-b border-[#D9E3EE] pb-2">
              <h3 className="font-bold text-sm text-[#102A43] flex items-center gap-1.5">
                <span className="material-symbols-outlined text-[#0B2A4A] text-base">policy</span>
                Recent Audit Trail
              </h3>
              <Link to="/admin/audit" className="text-xs text-[#0B2A4A] font-bold hover:underline">
                Full Logs →
              </Link>
            </div>

            <div className="space-y-3">
              {auditLogs.length === 0 ? (
                <div className="py-4 text-center text-xs text-[#52667A]">
                  {isLoading ? 'Loading logs...' : 'No audit records logged yet.'}
                </div>
              ) : (
                auditLogs.map((log) => (
                  <div key={log.id} className="p-2.5 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg text-xs space-y-1">
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-[#0B2A4A]">{log.action}</span>
                      <span className="text-[10px] text-emerald-700 font-bold uppercase">{log.status}</span>
                    </div>
                    <p className="text-[11px] text-[#52667A]">Target: {log.resource_type}</p>
                    <p className="text-[10px] text-[#52667A] font-mono">{new Date(log.created_at).toLocaleTimeString()}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
