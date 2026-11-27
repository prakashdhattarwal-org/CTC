import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, FileSpreadsheet, History, Search, X } from 'lucide-react';
import { useData } from '@/src/context/DataContext';
import type { VehicleSummary, WeightUnit } from '@/src/types';
import {
  exportGenericToExcel,
  exportRowsToCSV,
  formatDateDDMMYYYY,
  formatINR,
  formatWeight,
  kgToUnit,
} from '@/src/utils/formatters';

export const VehicleManagementPage: React.FC = () => {
  const { vehicles, settings } = useData();
  const [search, setSearch] = useState('');
  const [unit, setUnit] = useState<WeightUnit>(settings.defaultWeightUnit || 'Ton');
  const [minTrips, setMinTrips] = useState('0');
  const [detailVehicle, setDetailVehicle] = useState<VehicleSummary | null>(null);

  const filteredVehicles = useMemo(() => {
    const q = search.trim().toUpperCase().replace(/\s+/g, '');
    const min = parseInt(minTrips, 10) || 0;
    return vehicles
      .filter((v) => v.totalEntries > 0)
      .filter((v) => {
        if (q && !v.normalizedVehicleNumber.includes(q)) return false;
        if (v.totalEntries < min) return false;
        return true;
      })
      .sort((a, b) => b.latestEntryTimestamp - a.latestEntryTimestamp);
  }, [vehicles, search, minTrips]);

  const exportRows = useMemo(
    () =>
      filteredVehicles.map((v) => ({
        'Vehicle Number': v.vehicleNumber,
        'Total Entries': v.totalEntries,
        'First Recorded Date': formatDateDDMMYYYY(v.firstEntryDate),
        'Latest Recorded Date': formatDateDDMMYYYY(v.latestEntryDate),
        [`Total Gross (${unit})`]: kgToUnit(v.totalGrossWeightKg, unit),
        [`Total Net (${unit})`]: kgToUnit(v.totalNetWeightKg, unit),
        'Total Charges (INR)': v.totalCharges,
        'Last Material': v.lastMaterialName,
        'Last Supplier': v.lastSupplierName,
      })),
    [filteredVehicles, unit]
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
              placeholder="Search unique vehicle number..."
              className="w-full pl-9 pr-3 py-2 text-sm font-mono-tabular border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
            />
          </div>

          <select
            value={minTrips}
            onChange={(e) => setMinTrips(e.target.value)}
            className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
          >
            <option value="0">All Trip Counts</option>
            <option value="2">2+ Trips</option>
            <option value="5">5+ Trips</option>
            <option value="10">10+ Trips</option>
          </select>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['Ton', 'KG'] as WeightUnit[]).map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => setUnit(u)}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                  unit === u
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {u}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={exportRows.length === 0}
            onClick={() =>
              exportGenericToExcel(exportRows, 'Vehicles', 'ctc-vehicles-summary.xlsx')
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-40"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
            Excel
          </button>
          <button
            type="button"
            disabled={exportRows.length === 0}
            onClick={() => exportRowsToCSV(exportRows, 'ctc-vehicles-summary.csv')}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5 text-blue-800" />
            CSV
          </button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filteredVehicles.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No unique vehicles found matching your criteria.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 font-semibold whitespace-nowrap">Vehicle Number</th>
                  <th className="px-4 py-3 font-semibold text-right whitespace-nowrap">
                    Total Entries
                  </th>
                  <th className="px-4 py-3 font-semibold whitespace-nowrap">First Recorded</th>
                  <th className="px-4 py-3 font-semibold whitespace-nowrap">Latest Recorded</th>
                  <th className="px-4 py-3 font-semibold text-right whitespace-nowrap">
                    Total Gross ({unit})
                  </th>
                  <th className="px-4 py-3 font-semibold text-right whitespace-nowrap">
                    Total Net ({unit})
                  </th>
                  <th className="px-4 py-3 font-semibold text-right whitespace-nowrap">
                    Total Charges
                  </th>
                  <th className="px-4 py-3 font-semibold text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredVehicles.map((v) => (
                  <tr key={v.normalizedVehicleNumber} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono-tabular font-bold text-slate-900 whitespace-nowrap">
                      {v.vehicleNumber}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-tabular font-semibold whitespace-nowrap">
                      {v.totalEntries}
                    </td>
                    <td className="px-4 py-3 font-mono-tabular whitespace-nowrap">
                      {formatDateDDMMYYYY(v.firstEntryDate)}
                    </td>
                    <td className="px-4 py-3 font-mono-tabular whitespace-nowrap">
                      {formatDateDDMMYYYY(v.latestEntryDate)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-tabular whitespace-nowrap">
                      {formatWeight(kgToUnit(v.totalGrossWeightKg, unit), unit)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-tabular font-semibold text-blue-900 whitespace-nowrap">
                      {formatWeight(kgToUnit(v.totalNetWeightKg, unit), unit)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-tabular font-semibold whitespace-nowrap">
                      {formatINR(v.totalCharges)}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setDetailVehicle(v)}
                          className="px-2.5 py-1 text-xs font-medium text-slate-700 border border-slate-300 rounded-md hover:bg-slate-100"
                        >
                          Details
                        </button>
                        <Link
                          to={`/?search=${encodeURIComponent(v.normalizedVehicleNumber)}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-white bg-blue-900 rounded-md hover:bg-blue-800"
                        >
                          <History className="w-3 h-3" />
                          History
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Vehicle Details Modal */}
      {detailVehicle && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-w-lg w-full bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div>
                <h3 className="text-base font-bold font-mono-tabular text-slate-900">
                  {detailVehicle.vehicleNumber}
                </h3>
                <p className="text-xs text-slate-500">
                  {detailVehicle.totalEntries} recorded trips · Last seen{' '}
                  {formatDateDDMMYYYY(detailVehicle.latestEntryDate)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailVehicle(null)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-xs text-slate-500">Last Toll Plaza</div>
                  <div className="font-medium text-slate-900 mt-0.5">
                    {detailVehicle.lastTollPlazaName || '—'}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Last Supplier</div>
                  <div className="font-medium text-slate-900 mt-0.5">
                    {detailVehicle.lastSupplierName || '—'}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Last Transporter</div>
                  <div className="font-medium text-slate-900 mt-0.5">
                    {detailVehicle.lastTransporterName || '—'}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Last Location</div>
                  <div className="font-medium text-slate-900 mt-0.5">
                    {detailVehicle.lastLocationName || '—'}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Last Material</div>
                  <div className="font-medium text-slate-900 mt-0.5">
                    {detailVehicle.lastMaterialName || '—'}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Total Charges</div>
                  <div className="font-mono-tabular font-bold text-slate-900 mt-0.5">
                    {formatINR(detailVehicle.totalCharges)}
                  </div>
                </div>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDetailVehicle(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg bg-white"
              >
                Close
              </button>
              <Link
                to={`/?search=${encodeURIComponent(detailVehicle.normalizedVehicleNumber)}`}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-900 rounded-lg hover:bg-blue-800"
              >
                <History className="w-3.5 h-3.5" />
                View Complete History
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
