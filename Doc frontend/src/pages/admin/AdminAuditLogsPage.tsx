import React, { useState, useEffect } from 'react';
import { AdminService } from '../../services/adminService';
import { AuditLogResponse } from '../../types';

export const AdminAuditLogsPage: React.FC = () => {
  const [logs, setLogs] = useState<AuditLogResponse[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [actionFilter, setActionFilter] = useState('ALL');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fetchAuditLogs = async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const data = await AdminService.listAuditLogs(100, 0);
      setLogs(data);
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to fetch audit logs from backend.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchAuditLogs();
  }, []);

  const filtered = logs.filter((log) => {
    const matchesSearch =
      log.action.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.resource_type.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (log.resource_id && log.resource_id.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (log.actor_id && log.actor_id.toLowerCase().includes(searchTerm.toLowerCase()));
    const matchesAction = actionFilter === 'ALL' || log.action.toUpperCase().includes(actionFilter.toUpperCase());
    return matchesSearch && matchesAction;
  });

  return (
    <div className="space-y-6 antialiased">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#102A43]">Security & Operational Audit Trail</h1>
          <p className="text-xs text-[#52667A] mt-1">
            Immutable PostgreSQL append-only audit trail tracking security events, admissions, prescriptions, and administrative modifications.
          </p>
        </div>
        <button
          onClick={fetchAuditLogs}
          disabled={isLoading}
          className="px-3.5 py-2 bg-[#EEF4FA] hover:bg-[#D9E3EE] text-[#0B2A4A] font-bold text-xs rounded-lg transition-colors flex items-center gap-1 border border-[#D9E3EE] cursor-pointer disabled:opacity-60"
        >
          <span className="material-symbols-outlined text-sm">refresh</span>
          {isLoading ? 'Loading...' : 'Refresh Audit Trail'}
        </button>
      </div>

      {/* Error Alert */}
      {errorMessage && (
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 text-xs text-rose-800 flex items-center gap-2">
          <span className="material-symbols-outlined text-rose-600">error</span>
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Filter Row */}
      <div className="bg-white p-4 rounded-xl border border-[#D9E3EE] shadow-[0_2px_8px_rgba(11,42,74,0.06)] flex flex-col sm:flex-row gap-4 justify-between items-center">
        <div className="relative flex-1 w-full">
          <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-[#718096] text-sm">
            search
          </span>
          <input
            type="text"
            placeholder="Search action, actor ID, or resource..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full h-10 pl-9 pr-3 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg text-xs text-[#102A43] focus:ring-1 focus:ring-[#0B2A4A]"
          />
        </div>

        <div className="flex gap-2 flex-wrap">
          {['ALL', 'LOGIN', 'QUEUE', 'CONSULTATION', 'DOCUMENT', 'CONSENT', 'CLINIC'].map((act) => (
            <button
              key={act}
              onClick={() => setActionFilter(act)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                actionFilter === act
                  ? 'bg-[#0B2A4A] text-white shadow-xs'
                  : 'bg-[#EEF4FA] text-[#52667A] hover:bg-[#D9E3EE]'
              }`}
            >
              {act}
            </button>
          ))}
        </div>
      </div>

      {/* Audit Logs Table */}
      <div className="bg-white border border-[#D9E3EE] rounded-xl overflow-hidden shadow-[0_2px_8px_rgba(11,42,74,0.06)]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#EEF4FA] text-[#102A43] uppercase text-[10px] font-extrabold border-b border-[#D9E3EE]">
              <tr>
                <th className="px-4 py-3">Timestamp (UTC)</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Resource Target</th>
                <th className="px-4 py-3">Resource ID</th>
                <th className="px-4 py-3">Actor ID</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D9E3EE]">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-xs text-[#52667A]">
                    Loading audit events from PostgreSQL...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-xs text-[#52667A]">
                    No audit records matching query.
                  </td>
                </tr>
              ) : (
                filtered.map((log) => (
                  <tr key={log.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-4 py-3 font-mono text-[11px] text-[#52667A]">
                      {new Date(log.created_at).toLocaleString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', year: 'numeric', month: 'short', day: 'numeric' })}
                    </td>
                    <td className="px-4 py-3 font-bold text-[#0B2A4A]">
                      <span className="token-badge text-[11px]">{log.action}</span>
                    </td>
                    <td className="px-4 py-3 font-medium text-[#102A43]">{log.resource_type}</td>
                    <td className="px-4 py-3 font-mono text-[#52667A] text-[11px]">{log.resource_id ? `${log.resource_id.slice(0, 8)}...` : '-'}</td>
                    <td className="px-4 py-3 font-mono text-[#52667A] text-[11px]">{log.actor_id ? `${log.actor_id.slice(0, 8)}...` : 'System'}</td>
                    <td className="px-4 py-3">
                      <span className="bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase">
                        {log.status}
                      </span>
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
