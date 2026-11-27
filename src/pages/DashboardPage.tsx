import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import {
  ArrowRight,
  BarChart3,
  FilePlus2,
  FileSpreadsheet,
  Search,
  Truck,
  X,
} from 'lucide-react';
import { useAuth } from '@/src/context/AuthContext';
import { useData } from '@/src/context/DataContext';
import {
  fetchVehicleHistory,
  globalVehicleOrRstSearch,
  type GlobalSearchResult,
} from '@/src/services/entryService';
import { EntryDetailModal } from '@/src/components/EntryDetailModal';
import type { VehicleEntry, WeightUnit } from '@/src/types';
import {
  formatDateDDMMYYYY,
  formatINR,
  formatWeight,
  getNowInKolkata,
  getStartOfWeekKolkata,
  kgToUnit,
} from '@/src/utils/formatters';

export const DashboardPage: React.FC = () => {
  const { canEditEntries } = useAuth();
  const { entries, vehicles, masterData, settings, dataLoading } = useData();
  const [searchParams, setSearchParams] = useSearchParams();

  const [reportUnit, setReportUnit] = useState<WeightUnit>(settings.defaultWeightUnit || 'Ton');
  const [searchInput, setSearchInput] = useState(searchParams.get('search') || '');
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [searchResult, setSearchResult] = useState<GlobalSearchResult | null>(null);

  // History table filter & pagination inside search results
  const [historyStartDate, setHistoryStartDate] = useState('');
  const [historyEndDate, setHistoryEndDate] = useState('');
  const [historyPage, setHistoryPage] = useState(1);
  const HISTORY_PAGE_SIZE = 10;

  const [selectedEntry, setSelectedEntry] = useState<VehicleEntry | null>(null);

  useEffect(() => {
    setReportUnit(settings.defaultWeightUnit || 'Ton');
  }, [settings.defaultWeightUnit]);

  const executeSearch = async (term: string) => {
    const trimmed = term.trim();
    if (!trimmed) {
      setSearchResult(null);
      setSearchError('');
      return;
    }
    setSearching(true);
    setSearchError('');
    setHistoryPage(1);
    try {
      const res = await globalVehicleOrRstSearch(trimmed);
      setSearchResult(res);
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : 'Search failed.');
    } finally {
      setSearching(false);
    }
  };

  useEffect(() => {
    const paramQ = searchParams.get('search');
    if (paramQ) {
      setSearchInput(paramQ);
      void executeSearch(paramQ);
    }
  }, [searchParams]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchInput.trim()) {
      setSearchParams({ search: searchInput.trim() });
    } else {
      setSearchParams({});
      setSearchResult(null);
    }
  };

  const handleClearSearch = () => {
    setSearchInput('');
    setSearchResult(null);
    setSearchError('');
    setHistoryStartDate('');
    setHistoryEndDate('');
    setSearchParams({});
  };

  const handleSelectMatchedVehicle = async (normalizedVeh: string, displayVeh: string) => {
    setSearching(true);
    setHistoryPage(1);
    try {
      const list = await fetchVehicleHistory(normalizedVeh);
      setSearchResult((prev) =>
        prev
          ? {
              ...prev,
              selectedVehicleNumber: displayVeh,
              entries: list,
            }
          : null
      );
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : 'Unable to load vehicle history.');
    } finally {
      setSearching(false);
    }
  };

  // Filtered search history
  const filteredSearchEntries = useMemo(() => {
    if (!searchResult) return [];
    return searchResult.entries.filter((e) => {
      if (historyStartDate && e.entryDate < historyStartDate) return false;
      if (historyEndDate && e.entryDate > historyEndDate) return false;
      return true;
    });
  }, [searchResult, historyStartDate, historyEndDate]);

  const searchSummary = useMemo(() => {
    if (!filteredSearchEntries.length) return null;
    let grossKg = 0;
    let tareKg = 0;
    let netKg = 0;
    let totalCharges = 0;
    let firstDate = filteredSearchEntries[0].entryDate;
    let latestDate = filteredSearchEntries[0].entryDate;

    for (const e of filteredSearchEntries) {
      grossKg += e.grossWeightKg ?? 0;
      tareKg += e.tareWeightKg ?? 0;
      netKg += e.netWeightKg ?? 0;
      totalCharges += e.totalCharge ?? 0;
      if (e.entryDate < firstDate) firstDate = e.entryDate;
      if (e.entryDate > latestDate) latestDate = e.entryDate;
    }

    return {
      totalEntries: filteredSearchEntries.length,
      firstDate,
      latestDate,
      grossWeight: kgToUnit(grossKg, reportUnit),
      tareWeight: kgToUnit(tareKg, reportUnit),
      netWeight: kgToUnit(netKg, reportUnit),
      totalCharges,
    };
  }, [filteredSearchEntries, reportUnit]);

  const paginatedSearchEntries = useMemo(() => {
    const start = (historyPage - 1) * HISTORY_PAGE_SIZE;
    return filteredSearchEntries.slice(start, start + HISTORY_PAGE_SIZE);
  }, [filteredSearchEntries, historyPage]);

  const totalHistoryPages = Math.max(
    1,
    Math.ceil(filteredSearchEntries.length / HISTORY_PAGE_SIZE)
  );

  // Dashboard 10 KPIs from live Firestore records
  const stats = useMemo(() => {
    const { entryDate: todayStr } = getNowInKolkata();
    const weekStartStr = getStartOfWeekKolkata(todayStr);
    const monthPrefix = todayStr.slice(0, 7); // YYYY-MM

    let todayCount = 0;
    let weekCount = 0;
    let monthCount = 0;
    let grossKg = 0;
    let tareKg = 0;
    let netKg = 0;
    let totalCharges = 0;
    const uniqueVehicleSet = new Set<string>();

    for (const e of entries) {
      uniqueVehicleSet.add(e.normalizedVehicleNumber);
      if (e.entryDate === todayStr) todayCount++;
      if (e.entryDate >= weekStartStr && e.entryDate <= todayStr) weekCount++;
      if (e.entryDate.startsWith(monthPrefix)) monthCount++;
      grossKg += e.grossWeightKg ?? 0;
      tareKg += e.tareWeightKg ?? 0;
      netKg += e.netWeightKg ?? 0;
      totalCharges += e.totalCharge ?? 0;
    }

    const activeOperators = masterData.operators.filter((o) => o.status === 'active').length;

    return {
      totalEntries: entries.length,
      uniqueVehicles: Math.max(uniqueVehicleSet.size, vehicles.filter((v) => v.totalEntries > 0).length),
      todayEntries: todayCount,
      weekEntries: weekCount,
      monthEntries: monthCount,
      grossWeight: kgToUnit(grossKg, reportUnit),
      tareWeight: kgToUnit(tareKg, reportUnit),
      netWeight: kgToUnit(netKg, reportUnit),
      totalCharges,
      activeOperators,
    };
  }, [entries, vehicles, masterData.operators, reportUnit]);

  // Monthly Transport Summary & Chart (last 6 months)
  const monthlyData = useMemo(() => {
    const buckets = new Map<
      string,
      { month: string; entries: number; netWeightTon: number; charges: number }
    >();

    for (const e of entries) {
      const ym = e.entryDate.slice(0, 7);
      const curr = buckets.get(ym) ?? {
        month: ym,
        entries: 0,
        netWeightTon: 0,
        charges: 0,
      };
      curr.entries += 1;
      curr.netWeightTon += (e.netWeightKg ?? 0) / 1000;
      curr.charges += e.totalCharge ?? 0;
      buckets.set(ym, curr);
    }

    return Array.from(buckets.values())
      .sort((a, b) => a.month.localeCompare(b.month))
      .slice(-6)
      .map((item) => ({
        ...item,
        label: item.month,
        netWeightTon: Math.round(item.netWeightTon * 100) / 100,
        charges: Math.round(item.charges * 100) / 100,
      }));
  }, [entries]);

  const currentMonthSummary = useMemo(() => {
    const monthPrefix = getNowInKolkata().entryDate.slice(0, 7);
    let count = 0;
    let netKg = 0;
    let charges = 0;
    for (const e of entries) {
      if (e.entryDate.startsWith(monthPrefix)) {
        count++;
        netKg += e.netWeightKg ?? 0;
        charges += e.totalCharge ?? 0;
      }
    }
    return {
      count,
      netWeight: kgToUnit(netKg, reportUnit),
      charges,
    };
  }, [entries, reportUnit]);

  const frequentVehicles = useMemo(() => {
    return [...vehicles]
      .filter((v) => v.totalEntries > 0)
      .sort((a, b) => b.totalEntries - a.totalEntries)
      .slice(0, 6);
  }, [vehicles]);

  const operatorActivity = useMemo(() => {
    const latestByOperator = new Map<string, VehicleEntry>();
    for (const e of entries) {
      const key = e.operatorId || e.createdBy || 'unspecified';
      if (!latestByOperator.has(key)) {
        latestByOperator.set(key, e);
      }
    }
    return Array.from(latestByOperator.values()).slice(0, 6);
  }, [entries]);

  const recentEntries = useMemo(() => entries.slice(0, 8), [entries]);

  return (
    <div className="space-y-6">
      {/* Global Vehicle & RST Search Bar */}
      <section className="bg-slate-900 text-white rounded-xl p-5 sm:p-6 border border-slate-800">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 mb-4">
          <div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-white">
              Global Vehicle & RST History Search
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 mt-0.5">
              Retrieve complete historical transport records by full vehicle number, partial
              number, or unique RST number.
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 bg-slate-800 rounded-lg self-start">
            {(['Ton', 'KG'] as WeightUnit[]).map((unit) => (
              <button
                key={unit}
                type="button"
                onClick={() => setReportUnit(unit)}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  reportUnit === unit
                    ? 'bg-blue-700 text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Display in {unit}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search Vehicle Number (e.g. MH12AB1234 or 1234) or RST Number (e.g. RST001)..."
              className="w-full pl-10 pr-10 py-3 text-sm bg-white text-slate-900 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 placeholder:text-slate-400"
            />
            {searchInput && (
              <button
                type="button"
                onClick={handleClearSearch}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <button
            type="submit"
            disabled={searching}
            className="px-5 py-3 bg-blue-700 hover:bg-blue-600 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            {searching ? 'Searching...' : 'Search Records'}
          </button>
        </form>

        {searchError && (
          <div className="mt-3 text-xs text-red-200 bg-red-950/60 border border-red-800 rounded-lg px-3 py-2">
            {searchError}
          </div>
        )}
      </section>

      {/* Search Results Panel */}
      {searchResult && (
        <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-slate-200">
            <div>
              <div className="text-xs font-medium text-blue-800">
                {searchResult.matchedBy === 'rst'
                  ? 'Exact RST Match'
                  : `Vehicle Search Results (${searchResult.matchedVehicles.length} matching vehicle${searchResult.matchedVehicles.length === 1 ? '' : 's'})`}
              </div>
              <h3 className="font-display text-lg font-bold text-slate-900 mt-0.5">
                {searchResult.selectedVehicleNumber
                  ? `Vehicle ${searchResult.selectedVehicleNumber}`
                  : 'No Matching Vehicle or RST Found'}
              </h3>
            </div>
            <button
              type="button"
              onClick={handleClearSearch}
              className="self-start sm:self-auto px-3 py-1.5 text-xs font-medium text-slate-600 border border-slate-300 rounded-lg hover:bg-slate-50"
            >
              Close Search Results
            </button>
          </div>

          {searchResult.matchedVehicles.length > 1 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-slate-500 mr-1">Matched Vehicles:</span>
              {searchResult.matchedVehicles.map((v) => (
                <button
                  key={v.normalizedVehicleNumber}
                  type="button"
                  onClick={() =>
                    void handleSelectMatchedVehicle(
                      v.normalizedVehicleNumber,
                      v.vehicleNumber
                    )
                  }
                  className={`px-3 py-1.5 text-xs font-mono-tabular font-medium rounded-lg border transition-colors ${
                    searchResult.selectedVehicleNumber === v.vehicleNumber
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {v.vehicleNumber} ({v.totalEntries})
                </button>
              ))}
            </div>
          )}

          {searchSummary ? (
            <>
              {/* Search Result Summary Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-4 bg-slate-50 border border-slate-200 rounded-lg p-4">
                <div>
                  <div className="text-xs text-slate-500">Total Entries</div>
                  <div className="text-base font-mono-tabular font-bold text-slate-900 mt-0.5">
                    {searchSummary.totalEntries}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">First Entry</div>
                  <div className="text-sm font-mono-tabular font-medium text-slate-900 mt-0.5">
                    {formatDateDDMMYYYY(searchSummary.firstDate)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Latest Entry</div>
                  <div className="text-sm font-mono-tabular font-medium text-slate-900 mt-0.5">
                    {formatDateDDMMYYYY(searchSummary.latestDate)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Total Gross ({reportUnit})</div>
                  <div className="text-sm font-mono-tabular font-semibold text-slate-900 mt-0.5">
                    {formatWeight(searchSummary.grossWeight, reportUnit)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Total Tare ({reportUnit})</div>
                  <div className="text-sm font-mono-tabular font-semibold text-slate-900 mt-0.5">
                    {formatWeight(searchSummary.tareWeight, reportUnit)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Total Net ({reportUnit})</div>
                  <div className="text-sm font-mono-tabular font-bold text-blue-900 mt-0.5">
                    {formatWeight(searchSummary.netWeight, reportUnit)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Total Charges</div>
                  <div className="text-sm font-mono-tabular font-bold text-slate-900 mt-0.5">
                    {formatINR(searchSummary.totalCharges)}
                  </div>
                </div>
              </div>

              {/* Date Filter Controls */}
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  <div>
                    <label className="block text-xs text-slate-500 mb-1">From Date</label>
                    <input
                      type="date"
                      value={historyStartDate}
                      onChange={(e) => {
                        setHistoryStartDate(e.target.value);
                        setHistoryPage(1);
                      }}
                      className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-500 mb-1">To Date</label>
                    <input
                      type="date"
                      value={historyEndDate}
                      onChange={(e) => {
                        setHistoryEndDate(e.target.value);
                        setHistoryPage(1);
                      }}
                      className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-md"
                    />
                  </div>
                  {(historyStartDate || historyEndDate) && (
                    <button
                      type="button"
                      onClick={() => {
                        setHistoryStartDate('');
                        setHistoryEndDate('');
                      }}
                      className="mt-4 text-xs text-blue-800 hover:underline"
                    >
                      Clear Dates
                    </button>
                  )}
                </div>
                <div className="text-xs text-slate-500">
                  Click any row to inspect full entry details or print receipt
                </div>
              </div>

              {/* Historical Records Table */}
              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table className="w-full text-xs text-left border-collapse">
                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="px-3 py-2.5 font-semibold whitespace-nowrap">Date</th>
                      <th className="px-3 py-2.5 font-semibold whitespace-nowrap">Time</th>
                      <th className="px-3 py-2.5 font-semibold whitespace-nowrap">Toll Plaza</th>
                      <th className="px-3 py-2.5 font-semibold whitespace-nowrap">RST No.</th>
                      <th className="px-3 py-2.5 font-semibold whitespace-nowrap">Supplier</th>
                      <th className="px-3 py-2.5 font-semibold whitespace-nowrap">Transporter</th>
                      <th className="px-3 py-2.5 font-semibold whitespace-nowrap">Location</th>
                      <th className="px-3 py-2.5 font-semibold whitespace-nowrap">Material</th>
                      <th className="px-3 py-2.5 font-semibold text-right whitespace-nowrap">Gross</th>
                      <th className="px-3 py-2.5 font-semibold text-right whitespace-nowrap">Tare</th>
                      <th className="px-3 py-2.5 font-semibold text-right whitespace-nowrap">Net</th>
                      <th className="px-3 py-2.5 font-semibold whitespace-nowrap">Unit</th>
                      <th className="px-3 py-2.5 font-semibold text-right whitespace-nowrap">Charge 1</th>
                      <th className="px-3 py-2.5 font-semibold text-right whitespace-nowrap">Charge 2</th>
                      <th className="px-3 py-2.5 font-semibold text-right whitespace-nowrap">Total</th>
                      <th className="px-3 py-2.5 font-semibold whitespace-nowrap">Operator</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {paginatedSearchEntries.map((row) => (
                      <tr
                        key={row.id}
                        onClick={() => setSelectedEntry(row)}
                        className="hover:bg-blue-50/50 cursor-pointer transition-colors"
                      >
                        <td className="px-3 py-2.5 font-mono-tabular whitespace-nowrap">
                          {formatDateDDMMYYYY(row.entryDate)}
                        </td>
                        <td className="px-3 py-2.5 font-mono-tabular whitespace-nowrap">
                          {row.entryTime}
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap">{row.tollPlazaName || '—'}</td>
                        <td className="px-3 py-2.5 font-mono-tabular font-semibold text-blue-900 whitespace-nowrap">
                          {row.rstNumber}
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
                        <td className="px-3 py-2.5 text-right font-mono-tabular font-semibold text-slate-900 whitespace-nowrap">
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
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {totalHistoryPages > 1 && (
                <div className="flex items-center justify-between text-xs text-slate-600">
                  <span>
                    Page {historyPage} of {totalHistoryPages} ({filteredSearchEntries.length} records)
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={historyPage === 1}
                      onClick={() => setHistoryPage((p) => Math.max(1, p - 1))}
                      className="px-3 py-1.5 border border-slate-300 rounded-md disabled:opacity-40"
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      disabled={historyPage === totalHistoryPages}
                      onClick={() => setHistoryPage((p) => Math.min(totalHistoryPages, p + 1))}
                      className="px-3 py-1.5 border border-slate-300 rounded-md disabled:opacity-40"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="py-8 text-center text-sm text-slate-500">
              No transport history records matched "{searchInput}". Check the Vehicle Number or RST
              Number and try again.
            </div>
          )}
        </section>
      )}

      {/* 10 Dynamic KPI Cards */}
      <section aria-label="Operational Statistics">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
          {[
            { label: 'Total Vehicle Entries', value: stats.totalEntries.toLocaleString('en-IN') },
            { label: 'Unique Vehicles', value: stats.uniqueVehicles.toLocaleString('en-IN') },
            { label: "Today's Entries", value: stats.todayEntries.toLocaleString('en-IN') },
            { label: "This Week's Entries", value: stats.weekEntries.toLocaleString('en-IN') },
            { label: "This Month's Entries", value: stats.monthEntries.toLocaleString('en-IN') },
            {
              label: `Total Gross Weight`,
              value: formatWeight(stats.grossWeight, reportUnit),
            },
            {
              label: `Total Tare Weight`,
              value: formatWeight(stats.tareWeight, reportUnit),
            },
            {
              label: `Total Net Weight`,
              value: formatWeight(stats.netWeight, reportUnit),
              highlight: true,
            },
            {
              label: 'Total Transport Charges',
              value: formatINR(stats.totalCharges),
              highlight: true,
            },
            {
              label: 'Active Operators',
              value: stats.activeOperators.toLocaleString('en-IN'),
            },
          ].map((kpi) => (
            <div
              key={kpi.label}
              className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between"
            >
              <div className="text-xs font-medium text-slate-500">{kpi.label}</div>
              <div
                className={`mt-2 text-lg sm:text-xl font-mono-tabular font-bold truncate ${
                  kpi.highlight ? 'text-blue-900' : 'text-slate-900'
                }`}
              >
                {dataLoading ? '—' : kpi.value}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Quick Actions Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <Link
          to="/entries/new"
          className="flex items-center justify-between p-4 bg-white border border-slate-200 rounded-xl hover:border-blue-700 transition-colors group"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 bg-blue-50 text-blue-900 rounded-lg shrink-0">
              <FilePlus2 className="w-4 h-4" />
            </div>
            <span className="text-sm font-semibold text-slate-900 truncate">Add Vehicle Entry</span>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-blue-900 shrink-0" />
        </Link>

        <button
          type="button"
          onClick={() => document.querySelector<HTMLInputElement>('input[placeholder*="Search Vehicle"]')?.focus()}
          className="flex items-center justify-between p-4 bg-white border border-slate-200 rounded-xl hover:border-blue-700 transition-colors group text-left"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 bg-slate-100 text-slate-800 rounded-lg shrink-0">
              <Search className="w-4 h-4" />
            </div>
            <span className="text-sm font-semibold text-slate-900 truncate">Search Vehicle</span>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-blue-900 shrink-0" />
        </button>

        <Link
          to="/records"
          className="flex items-center justify-between p-4 bg-white border border-slate-200 rounded-xl hover:border-blue-700 transition-colors group"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 bg-slate-100 text-slate-800 rounded-lg shrink-0">
              <FileSpreadsheet className="w-4 h-4" />
            </div>
            <span className="text-sm font-semibold text-slate-900 truncate">View All Records</span>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-blue-900 shrink-0" />
        </Link>

        <Link
          to="/reports"
          className="flex items-center justify-between p-4 bg-white border border-slate-200 rounded-xl hover:border-blue-700 transition-colors group"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 bg-slate-100 text-slate-800 rounded-lg shrink-0">
              <BarChart3 className="w-4 h-4" />
            </div>
            <span className="text-sm font-semibold text-slate-900 truncate">Generate Report</span>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-blue-900 shrink-0" />
        </Link>
      </section>

      {/* Main Analytics + Recent Entries */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Monthly Transport Summary & Chart */}
        <section className="xl:col-span-1 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between space-y-4">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900">
              Monthly Transport Summary
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Current month volume and charges across active records
            </p>
            <div className="grid grid-cols-3 gap-3 mt-4 pt-4 border-t border-slate-100">
              <div>
                <div className="text-xs text-slate-500">Entries</div>
                <div className="text-base font-mono-tabular font-bold text-slate-900 mt-0.5">
                  {currentMonthSummary.count}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Net ({reportUnit})</div>
                <div className="text-base font-mono-tabular font-bold text-blue-900 mt-0.5">
                  {formatWeight(currentMonthSummary.netWeight, reportUnit)}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Charges</div>
                <div className="text-sm font-mono-tabular font-bold text-slate-900 mt-0.5 truncate">
                  {formatINR(currentMonthSummary.charges)}
                </div>
              </div>
            </div>
          </div>

          <div className="h-56 w-full">
            {monthlyData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} allowDecimals={false} />
                  <Tooltip
                    formatter={(value, name) =>
                      name === 'entries'
                        ? [value ?? 0, 'Entries']
                        : [`${value ?? 0} Ton`, 'Net Weight']
                    }
                  />
                  <Bar dataKey="entries" fill="#1e3a8a" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-lg">
                Monthly chart populates as entries are logged.
              </div>
            )}
          </div>
        </section>

        {/* Recent Vehicle Entries Widget */}
        <section className="xl:col-span-2 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900">
                Recent Vehicle Entries
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Live updates across all toll plazas and operators
              </p>
            </div>
            <Link
              to="/records"
              className="text-xs font-medium text-blue-800 hover:text-blue-950 whitespace-nowrap"
            >
              View All
            </Link>
          </div>

          {recentEntries.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <Truck className="w-8 h-8 text-slate-300 mx-auto" />
              <div className="text-sm font-medium text-slate-700">No vehicle entries recorded yet</div>
              <p className="text-xs text-slate-500">
                Log your first weighbridge entry to populate live dashboard telemetry.
              </p>
              <Link
                to="/entries/new"
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-900 text-white text-xs font-medium rounded-lg hover:bg-blue-800"
              >
                Log First Entry
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold whitespace-nowrap">Date</th>
                    <th className="px-4 py-2.5 font-semibold whitespace-nowrap">Vehicle No.</th>
                    <th className="px-4 py-2.5 font-semibold whitespace-nowrap">RST No.</th>
                    <th className="px-4 py-2.5 font-semibold whitespace-nowrap">Supplier</th>
                    <th className="px-4 py-2.5 font-semibold whitespace-nowrap">Material</th>
                    <th className="px-4 py-2.5 font-semibold text-right whitespace-nowrap">Net Weight</th>
                    <th className="px-4 py-2.5 font-semibold text-right whitespace-nowrap">Total Charge</th>
                    <th className="px-4 py-2.5 font-semibold whitespace-nowrap">Operator</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recentEntries.map((row) => (
                    <tr
                      key={row.id}
                      onClick={() => setSelectedEntry(row)}
                      className="hover:bg-slate-50 cursor-pointer transition-colors"
                    >
                      <td className="px-4 py-2.5 font-mono-tabular whitespace-nowrap">
                        {formatDateDDMMYYYY(row.entryDate)}
                      </td>
                      <td className="px-4 py-2.5 font-mono-tabular font-semibold text-slate-900 whitespace-nowrap">
                        {row.vehicleNumber}
                      </td>
                      <td className="px-4 py-2.5 font-mono-tabular text-blue-900 font-medium whitespace-nowrap">
                        {row.rstNumber}
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap">{row.supplierName || '—'}</td>
                      <td className="px-4 py-2.5 whitespace-nowrap">{row.materialName || '—'}</td>
                      <td className="px-4 py-2.5 text-right font-mono-tabular font-medium whitespace-nowrap">
                        {formatWeight(row.netWeight, row.weightUnit)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono-tabular font-semibold whitespace-nowrap">
                        {formatINR(row.totalCharge)}
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap">{row.operatorName || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* Bottom Row: Frequently Used Vehicles & Operator Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-slate-900">
              Frequently Used Vehicles
            </h3>
            <Link to="/vehicles" className="text-xs font-medium text-blue-800 hover:text-blue-950">
              All Vehicles
            </Link>
          </div>
          {frequentVehicles.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              Frequent vehicles will appear after entries are saved.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {frequentVehicles.map((v) => (
                <button
                  key={v.normalizedVehicleNumber}
                  type="button"
                  onClick={() => setSearchParams({ search: v.normalizedVehicleNumber })}
                  className="w-full px-5 py-3 flex items-center justify-between hover:bg-slate-50 text-left transition-colors"
                >
                  <div>
                    <div className="font-mono-tabular text-sm font-semibold text-slate-900">
                      {v.vehicleNumber}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      Last seen {formatDateDDMMYYYY(v.latestEntryDate)} · {v.lastMaterialName || '—'}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono-tabular text-sm font-bold text-blue-900">
                      {v.totalEntries} {v.totalEntries === 1 ? 'trip' : 'trips'}
                    </div>
                    <div className="font-mono-tabular text-xs text-slate-500">
                      {formatWeight(kgToUnit(v.totalNetWeightKg, reportUnit), reportUnit)}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h3 className="font-display text-base font-semibold text-slate-900">
              Operator Activity
            </h3>
          </div>
          {operatorActivity.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              Latest entry per operator will appear here.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {operatorActivity.map((entry) => (
                <div
                  key={entry.operatorId || entry.id}
                  onClick={() => setSelectedEntry(entry)}
                  className="px-5 py-3 flex items-center justify-between hover:bg-slate-50 cursor-pointer transition-colors"
                >
                  <div>
                    <div className="text-sm font-semibold text-slate-900">
                      {entry.operatorName || entry.createdByName || '—'}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {entry.vehicleNumber} · RST {entry.rstNumber}
                      {entry.tollPlazaName ? ` · ${entry.tollPlazaName}` : ''}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono-tabular text-xs font-medium text-slate-900">
                      {formatDateDDMMYYYY(entry.entryDate)} · {entry.entryTime}
                    </div>
                    <div className="font-mono-tabular text-xs text-slate-500">
                      {formatINR(entry.totalCharge)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <EntryDetailModal
        entry={selectedEntry}
        canEdit={canEditEntries}
        onClose={() => setSelectedEntry(null)}
      />
    </div>
  );
};
