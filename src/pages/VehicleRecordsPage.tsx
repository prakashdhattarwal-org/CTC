import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Archive,
  ArchiveRestore,
  ArrowUpDown,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  Pencil,
  Printer,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import { useAuth } from '@/src/context/AuthContext';
import { useData } from '@/src/context/DataContext';
import {
  archiveVehicleEntry,
  deleteVehicleEntryPermanently,
  fetchArchivedEntries,
} from '@/src/services/entryService';
import { EntryDetailModal } from '@/src/components/EntryDetailModal';
import { DotMatrixPrint } from '@/src/components/DotMatrixPrint';
import { ConfirmDialog } from '@/src/components/ConfirmDialog';
import type { VehicleEntry } from '@/src/types';
import {
  entriesToExportRows,
  exportEntriesToExcel,
  exportRowsToCSV,
  formatDateDDMMYYYY,
  formatINR,
} from '@/src/utils/formatters';

type SortKey = 'entryTimestamp' | 'vehicleNumber' | 'rstNumber' | 'netWeightKg' | 'totalCharge';

export const VehicleRecordsPage: React.FC = () => {
  const { profile, isAdmin, canEditEntries } = useAuth();
  const { entries, masterData, printConfig } = useData();
  const navigate = useNavigate();

  const [viewMode, setViewMode] = useState<'active' | 'archived'>('active');
  const [archivedEntries, setArchivedEntries] = useState<VehicleEntry[]>([]);
  const [loadingArchived, setLoadingArchived] = useState(false);

  // Filters
  const [searchText, setSearchText] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [vehicleFilter, setVehicleFilter] = useState('');
  const [rstFilter, setRstFilter] = useState('');
  const [supplierFilter, setSupplierFilter] = useState('');
  const [transporterFilter, setTransporterFilter] = useState('');
  const [locationFilter, setLocationFilter] = useState('');
  const [materialFilter, setMaterialFilter] = useState('');
  const [operatorFilter, setOperatorFilter] = useState('');

  // Sorting & Pagination
  const [sortKey, setSortKey] = useState<SortKey>('entryTimestamp');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 15;

  // Modals
  const [selectedEntry, setSelectedEntry] = useState<VehicleEntry | null>(null);
  const [dotMatrixTarget, setDotMatrixTarget] = useState<{
    entry: VehicleEntry;
    isReprint: boolean;
    forcePreview: boolean;
  } | null>(null);
  const [confirmState, setConfirmState] = useState<{
    type: 'archive' | 'delete';
    entry: VehicleEntry;
  } | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState('');

  const handleToggleViewMode = async (mode: 'active' | 'archived') => {
    setViewMode(mode);
    setPage(1);
    if (mode === 'archived' && isAdmin) {
      setLoadingArchived(true);
      try {
        const list = await fetchArchivedEntries();
        setArchivedEntries(list);
      } catch (err) {
        setActionError(err instanceof Error ? err.message : 'Unable to load archived records.');
      } finally {
        setLoadingArchived(false);
      }
    }
  };

  const sourceList = viewMode === 'active' ? entries : archivedEntries;

  const filteredEntries = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    const vf = vehicleFilter.trim().toUpperCase().replace(/\s+/g, '');
    const rf = rstFilter.trim().toUpperCase().replace(/\s+/g, '');

    return sourceList
      .filter((e) => {
        if (startDate && e.entryDate < startDate) return false;
        if (endDate && e.entryDate > endDate) return false;
        if (vf && !e.normalizedVehicleNumber.includes(vf)) return false;
        if (rf && !e.normalizedRstNumber.includes(rf)) return false;
        if (supplierFilter && e.supplierId !== supplierFilter) return false;
        if (transporterFilter && e.transporterId !== transporterFilter) return false;
        if (locationFilter && e.locationId !== locationFilter) return false;
        if (materialFilter && e.materialId !== materialFilter) return false;
        if (operatorFilter && e.operatorId !== operatorFilter) return false;
        if (q) {
          const hay = `${e.vehicleNumber} ${e.rstNumber} ${e.tollPlazaName} ${e.supplierName} ${e.transporterName} ${e.locationName} ${e.materialName} ${e.operatorName}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        let cmp = 0;
        if (sortKey === 'entryTimestamp') cmp = a.entryTimestamp - b.entryTimestamp;
        else if (sortKey === 'netWeightKg') cmp = (a.netWeightKg ?? -1) - (b.netWeightKg ?? -1);
        else if (sortKey === 'totalCharge') cmp = (a.totalCharge ?? -1) - (b.totalCharge ?? -1);
        else if (sortKey === 'vehicleNumber') cmp = a.vehicleNumber.localeCompare(b.vehicleNumber);
        else if (sortKey === 'rstNumber') cmp = a.rstNumber.localeCompare(b.rstNumber);
        return sortDir === 'asc' ? cmp : -cmp;
      });
  }, [
    sourceList,
    searchText,
    startDate,
    endDate,
    vehicleFilter,
    rstFilter,
    supplierFilter,
    transporterFilter,
    locationFilter,
    materialFilter,
    operatorFilter,
    sortKey,
    sortDir,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredEntries.length / PAGE_SIZE));
  const paginated = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filteredEntries.slice(start, start + PAGE_SIZE);
  }, [filteredEntries, page]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('desc');
    }
  };

  const resetFilters = () => {
    setSearchText('');
    setStartDate('');
    setEndDate('');
    setVehicleFilter('');
    setRstFilter('');
    setSupplierFilter('');
    setTransporterFilter('');
    setLocationFilter('');
    setMaterialFilter('');
    setOperatorFilter('');
    setPage(1);
  };

  const handleConfirmAction = async () => {
    if (!confirmState || !profile) return;
    setActionLoading(true);
    setActionError('');
    try {
      if (confirmState.type === 'archive') {
        await archiveVehicleEntry(confirmState.entry, {
          uid: profile.uid,
          name: profile.fullName,
        });
      } else {
        await deleteVehicleEntryPermanently(confirmState.entry, {
          uid: profile.uid,
          name: profile.fullName,
        });
      }
      if (viewMode === 'archived') {
        const refreshed = await fetchArchivedEntries();
        setArchivedEntries(refreshed);
      }
      setConfirmState(null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4 no-print">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2">
            {isAdmin && (
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => void handleToggleViewMode('active')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                    viewMode === 'active'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Active Records
                </button>
                <button
                  type="button"
                  onClick={() => void handleToggleViewMode('archived')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                    viewMode === 'archived'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Archived
                </button>
              </div>
            )}
            <span className="text-xs text-slate-500">
              Showing {filteredEntries.length} record{filteredEntries.length === 1 ? '' : 's'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={filteredEntries.length === 0}
              onClick={() => exportEntriesToExcel(filteredEntries)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
              Excel
            </button>
            <button
              type="button"
              disabled={filteredEntries.length === 0}
              onClick={() =>
                exportRowsToCSV(entriesToExportRows(filteredEntries), 'ctc-vehicle-records.csv')
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 text-blue-800" />
              CSV
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              Print
            </button>
          </div>
        </div>

        {/* Filter Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => {
                setSearchText(e.target.value);
                setPage(1);
              }}
              placeholder="Quick search across vehicle, RST, party, material..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
            />
          </div>

          <input
            type="text"
            value={vehicleFilter}
            onChange={(e) => {
              setVehicleFilter(e.target.value);
              setPage(1);
            }}
            placeholder="Filter Vehicle No."
            className="px-3 py-2 text-xs font-mono-tabular border border-slate-300 rounded-lg"
          />

          <input
            type="text"
            value={rstFilter}
            onChange={(e) => {
              setRstFilter(e.target.value);
              setPage(1);
            }}
            placeholder="Filter RST No."
            className="px-3 py-2 text-xs font-mono-tabular border border-slate-300 rounded-lg"
          />

          <div className="grid grid-cols-2 gap-2">
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setPage(1);
              }}
              title="From Date"
              className="px-2 py-2 text-xs border border-slate-300 rounded-lg"
            />
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setPage(1);
              }}
              title="To Date"
              className="px-2 py-2 text-xs border border-slate-300 rounded-lg"
            />
          </div>

          <select
            value={supplierFilter}
            onChange={(e) => {
              setSupplierFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
          >
            <option value="">All Suppliers</option>
            {masterData.suppliers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>

          <select
            value={transporterFilter}
            onChange={(e) => {
              setTransporterFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
          >
            <option value="">All Transporters</option>
            {masterData.transporters.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>

          <select
            value={locationFilter}
            onChange={(e) => {
              setLocationFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
          >
            <option value="">All Locations</option>
            {masterData.locations.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>

          <select
            value={materialFilter}
            onChange={(e) => {
              setMaterialFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
          >
            <option value="">All Materials</option>
            {masterData.materials.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>

          <div className="flex gap-2">
            <select
              value={operatorFilter}
              onChange={(e) => {
                setOperatorFilter(e.target.value);
                setPage(1);
              }}
              className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
            >
              <option value="">All Operators</option>
              {masterData.operators.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={resetFilters}
              className="px-3 py-2 text-xs font-medium text-slate-600 border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap"
            >
              Reset
            </button>
          </div>
        </div>
      </div>

      {actionError && (
        <div className="p-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg">
          {actionError}
        </div>
      )}

      {/* Records Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loadingArchived ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Loading archived records...
          </div>
        ) : paginated.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No vehicle records match the selected filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-3 py-3 font-semibold whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('entryTimestamp')}
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      Entry Date <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="px-3 py-3 font-semibold whitespace-nowrap">Toll Plaza</th>
                  <th className="px-3 py-3 font-semibold whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('rstNumber')}
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      RST No. <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="px-3 py-3 font-semibold whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('vehicleNumber')}
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      Vehicle No. <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="px-3 py-3 font-semibold whitespace-nowrap">Supplier</th>
                  <th className="px-3 py-3 font-semibold whitespace-nowrap">Transporter</th>
                  <th className="px-3 py-3 font-semibold whitespace-nowrap">Location</th>
                  <th className="px-3 py-3 font-semibold whitespace-nowrap">Material</th>
                  <th className="px-3 py-3 font-semibold text-right whitespace-nowrap">Gross</th>
                  <th className="px-3 py-3 font-semibold text-right whitespace-nowrap">Tare</th>
                  <th className="px-3 py-3 font-semibold text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('netWeightKg')}
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      Net <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="px-3 py-3 font-semibold whitespace-nowrap">Unit</th>
                  <th className="px-3 py-3 font-semibold text-right whitespace-nowrap">Charge 1</th>
                  <th className="px-3 py-3 font-semibold text-right whitespace-nowrap">Charge 2</th>
                  <th className="px-3 py-3 font-semibold text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('totalCharge')}
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      Total <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="px-3 py-3 font-semibold whitespace-nowrap">Operator</th>
                  <th className="px-3 py-3 font-semibold whitespace-nowrap">Created By</th>
                  <th className="px-3 py-3 font-semibold text-right whitespace-nowrap no-print">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginated.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-3 py-2.5 font-mono-tabular whitespace-nowrap">
                      {formatDateDDMMYYYY(row.entryDate)}{' '}
                      <span className="text-slate-400">{row.entryTime}</span>
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">{row.tollPlazaName || '—'}</td>
                    <td className="px-3 py-2.5 font-mono-tabular font-semibold text-blue-900 whitespace-nowrap">
                      {row.rstNumber}
                    </td>
                    <td className="px-3 py-2.5 font-mono-tabular font-semibold text-slate-900 whitespace-nowrap">
                      {row.vehicleNumber}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">{row.supplierName || '—'}</td>
                    <td className="px-3 py-2.5 whitespace-nowrap">{row.transporterName || '—'}</td>
                    <td className="px-3 py-2.5 whitespace-nowrap">{row.locationName || '—'}</td>
                    <td className="px-3 py-2.5 whitespace-nowrap">{row.materialName || '—'}</td>
                    <td className="px-3 py-2.5 text-right font-mono-tabular whitespace-nowrap">
                      {row.grossWeight !== null && row.grossWeight !== undefined ? row.grossWeight : '—'}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono-tabular whitespace-nowrap">
                      {row.tareWeight !== null && row.tareWeight !== undefined ? row.tareWeight : '—'}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono-tabular font-semibold whitespace-nowrap">
                      {row.netWeight !== null && row.netWeight !== undefined ? row.netWeight : '—'}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">{row.weightUnit}</td>
                    <td className="px-3 py-2.5 text-right font-mono-tabular whitespace-nowrap">
                      {formatINR(row.charge1)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono-tabular whitespace-nowrap">
                      {formatINR(row.charge2)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono-tabular font-semibold whitespace-nowrap">
                      {formatINR(row.totalCharge)}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">{row.operatorName || '—'}</td>
                    <td className="px-3 py-2.5 whitespace-nowrap text-slate-500">
                      {row.createdByName}
                    </td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap no-print">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setSelectedEntry(row)}
                          title="View Details"
                          className="p-1.5 text-slate-500 hover:text-blue-900 rounded hover:bg-blue-50"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDotMatrixTarget({ entry: row, isReprint: false, forcePreview: false })
                          }
                          title="Print Dot Matrix"
                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded"
                        >
                          <Printer className="w-3 h-3" />
                          DM
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDotMatrixTarget({ entry: row, isReprint: false, forcePreview: true })
                          }
                          title="Dot Matrix Print Preview"
                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-700 border border-slate-200 hover:bg-slate-100 rounded"
                        >
                          Preview
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate(`/receipt/${row.id}`)}
                          title="Print A4"
                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-blue-900 bg-blue-50 hover:bg-blue-100 rounded"
                        >
                          <FileText className="w-3 h-3" />
                          A4
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDotMatrixTarget({ entry: row, isReprint: true, forcePreview: false })
                          }
                          title="Print Again (Reprint)"
                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-700 border border-slate-200 hover:bg-slate-100 rounded"
                        >
                          <RefreshCw className="w-3 h-3" />
                          Again
                        </button>
                        {canEditEntries && (row.status === 'active' || isAdmin) && (
                          <button
                            type="button"
                            onClick={() => navigate(`/entries/edit/${row.id}`)}
                            title="Edit Record"
                            className="p-1.5 text-slate-500 hover:text-slate-900 rounded hover:bg-slate-100"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {isAdmin && (
                          <>
                            <button
                              type="button"
                              onClick={() => setConfirmState({ type: 'archive', entry: row })}
                              title={row.status === 'active' ? 'Archive Record' : 'Restore Record'}
                              className="p-1.5 text-slate-500 hover:text-amber-700 rounded hover:bg-amber-50"
                            >
                              {row.status === 'active' ? (
                                <Archive className="w-3.5 h-3.5" />
                              ) : (
                                <ArchiveRestore className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmState({ type: 'delete', entry: row })}
                              title="Permanently Delete"
                              className="p-1.5 text-slate-500 hover:text-red-700 rounded hover:bg-red-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="px-4 py-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600 no-print">
            <span>
              Page {page} of {totalPages}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page === 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 border border-slate-300 rounded-md disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page === totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-3 py-1.5 border border-slate-300 rounded-md disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      <EntryDetailModal
        entry={selectedEntry}
        canEdit={canEditEntries}
        onClose={() => setSelectedEntry(null)}
        onEdit={(entry) => {
          setSelectedEntry(null);
          navigate(`/entries/edit/${entry.id}`);
        }}
      />

      <DotMatrixPrint
        open={Boolean(dotMatrixTarget)}
        entry={dotMatrixTarget?.entry ?? null}
        printConfig={printConfig}
        isReprint={dotMatrixTarget?.isReprint ?? false}
        forcePreview={dotMatrixTarget?.forcePreview ?? false}
        onClose={() => setDotMatrixTarget(null)}
      />

      <ConfirmDialog
        open={Boolean(confirmState)}
        variant={confirmState?.type === 'delete' ? 'danger' : 'warning'}
        title={
          confirmState?.type === 'delete'
            ? 'Permanently Delete Vehicle Record?'
            : confirmState?.entry.status === 'active'
              ? 'Archive Vehicle Record?'
              : 'Restore Archived Record?'
        }
        description={
          confirmState?.type === 'delete'
            ? `This will permanently remove entry ${confirmState.entry.id} (${confirmState.entry.vehicleNumber}) and release RST ${confirmState.entry.rstNumber}. This action cannot be undone.`
            : confirmState?.entry.status === 'active'
              ? `Archiving preserves RST uniqueness (${confirmState.entry.rstNumber}) while removing this record from active totals.`
              : `Restoring ${confirmState?.entry.rstNumber} will include it in active records and vehicle totals again.`
        }
        confirmLabel={
          confirmState?.type === 'delete'
            ? 'Delete Permanently'
            : confirmState?.entry.status === 'active'
              ? 'Archive'
              : 'Restore'
        }
        loading={actionLoading}
        onCancel={() => setConfirmState(null)}
        onConfirm={() => void handleConfirmAction()}
      />
    </div>
  );
};
