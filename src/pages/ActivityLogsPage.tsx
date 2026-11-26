import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, FileSpreadsheet, RefreshCw, Search } from 'lucide-react';
import { fetchActivityLogs } from '@/src/services/activityLogService';
import type { ActivityLog } from '@/src/types';
import {
  exportGenericToExcel,
  exportRowsToCSV,
  formatTimestampKolkata,
} from '@/src/utils/formatters';

export const ActivityLogsPage: React.FC = () => {
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('');

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const list = await fetchActivityLogs(300);
      setLogs(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load activity logs.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  const distinctActions = useMemo(
    () => Array.from(new Set(logs.map((l) => l.action))).sort(),
    [logs]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((l) => {
      if (actionFilter && l.action !== actionFilter) return false;
      if (q) {
        const hay = `${l.userName} ${l.action} ${l.entityType} ${l.recordId} ${l.details}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [logs, search, actionFilter]);

  const exportRows = useMemo(
    () =>
      filtered.map((l) => ({
        'Activity ID': l.id,
        Timestamp: formatTimestampKolkata(l.timestamp),
        User: l.userName,
        'User ID': l.userId,
        Action: l.action,
        Entity: l.entityType,
        'Record ID': l.recordId,
        'Changed Fields': l.changedFields.join(', '),
        Details: l.details,
      })),
    [filtered]
  );

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search user, action, record ID, details..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg"
            />
          </div>

          <select
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
          >
            <option value="">All Actions</option>
            {distinctActions.map((act) => (
              <option key={act} value={act}>
                {act}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void loadLogs()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
          <button
            type="button"
            disabled={exportRows.length === 0}
            onClick={() =>
              exportGenericToExcel(exportRows, 'ActivityLogs', 'ctc-activity-logs.xlsx')
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-40"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
            Excel
          </button>
          <button
            type="button"
            disabled={exportRows.length === 0}
            onClick={() => exportRowsToCSV(exportRows, 'ctc-activity-logs.csv')}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5 text-blue-800" />
            CSV
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl">
          {error}
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">Loading audit logs...</div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">No activity logs found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 font-semibold whitespace-nowrap">Timestamp (IST)</th>
                  <th className="px-4 py-3 font-semibold whitespace-nowrap">User</th>
                  <th className="px-4 py-3 font-semibold whitespace-nowrap">Action</th>
                  <th className="px-4 py-3 font-semibold whitespace-nowrap">Record ID</th>
                  <th className="px-4 py-3 font-semibold whitespace-nowrap">Changed Fields</th>
                  <th className="px-4 py-3 font-semibold">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((l) => (
                  <tr key={l.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-mono-tabular whitespace-nowrap">
                      {formatTimestampKolkata(l.timestamp)}
                    </td>
                    <td className="px-4 py-2.5 font-medium text-slate-900 whitespace-nowrap">
                      {l.userName}
                    </td>
                    <td className="px-4 py-2.5 font-mono-tabular font-semibold text-blue-900 whitespace-nowrap">
                      {l.action}
                    </td>
                    <td className="px-4 py-2.5 font-mono-tabular text-slate-600 whitespace-nowrap">
                      {l.recordId}
                    </td>
                    <td className="px-4 py-2.5 text-slate-500 whitespace-nowrap">
                      {l.changedFields.join(', ') || '—'}
                    </td>
                    <td className="px-4 py-2.5 text-slate-700 min-w-[240px]">{l.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
