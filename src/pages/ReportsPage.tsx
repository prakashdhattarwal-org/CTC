import React, { useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { Download, FileSpreadsheet, FileText, Printer } from 'lucide-react';
import { useData } from '@/src/context/DataContext';
import type { ReportType, WeightUnit } from '@/src/types';
import {
  exportGenericToExcel,
  exportReportToPDF,
  exportRowsToCSV,
  formatDateDDMMYYYY,
  formatINR,
  formatWeight,
  getStartOfWeekKolkata,
  kgToUnit,
} from '@/src/utils/formatters';

const REPORT_TYPES: { id: ReportType; label: string }[] = [
  { id: 'daily', label: 'Daily Vehicle Report' },
  { id: 'weekly', label: 'Weekly Vehicle Report' },
  { id: 'monthly', label: 'Monthly Vehicle Report' },
  { id: 'vehicle', label: 'Vehicle-wise Report' },
  { id: 'supplier', label: 'Supplier-wise Report' },
  { id: 'transporter', label: 'Transporter-wise Report' },
  { id: 'location', label: 'Location-wise Report' },
  { id: 'material', label: 'Material-wise Report' },
  { id: 'operator', label: 'Operator-wise Report' },
  { id: 'grossWeight', label: 'Gross Weight Report' },
  { id: 'netWeight', label: 'Net Weight Report' },
  { id: 'transportCharges', label: 'Transport Charges Report' },
  { id: 'tollPlaza', label: 'Toll Plaza-wise Report' },
];

interface GroupedRow {
  key: string;
  label: string;
  entries: number;
  uniqueVehicles: number;
  grossWeight: number;
  tareWeight: number;
  netWeight: number;
  charge1: number;
  charge2: number;
  totalCharge: number;
}

export const ReportsPage: React.FC = () => {
  const { entries, masterData, settings } = useData();
  const [reportType, setReportType] = useState<ReportType>('daily');
  const [unit, setUnit] = useState<WeightUnit>(settings.defaultWeightUnit || 'Ton');

  // All 10 required report filters
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [vehicleFilter, setVehicleFilter] = useState('');
  const [rstFilter, setRstFilter] = useState('');
  const [supplierId, setSupplierId] = useState('');
  const [transporterId, setTransporterId] = useState('');
  const [locationId, setLocationId] = useState('');
  const [materialId, setMaterialId] = useState('');
  const [operatorId, setOperatorId] = useState('');
  const [tollPlazaId, setTollPlazaId] = useState('');

  const filteredEntries = useMemo(() => {
    const vf = vehicleFilter.trim().toUpperCase().replace(/\s+/g, '');
    const rf = rstFilter.trim().toUpperCase().replace(/\s+/g, '');
    return entries.filter((e) => {
      if (startDate && e.entryDate < startDate) return false;
      if (endDate && e.entryDate > endDate) return false;
      if (vf && !e.normalizedVehicleNumber.includes(vf)) return false;
      if (rf && !e.normalizedRstNumber.includes(rf)) return false;
      if (supplierId && e.supplierId !== supplierId) return false;
      if (transporterId && e.transporterId !== transporterId) return false;
      if (locationId && e.locationId !== locationId) return false;
      if (materialId && e.materialId !== materialId) return false;
      if (operatorId && e.operatorId !== operatorId) return false;
      if (tollPlazaId && e.tollPlazaId !== tollPlazaId) return false;
      return true;
    });
  }, [
    entries,
    startDate,
    endDate,
    vehicleFilter,
    rstFilter,
    supplierId,
    transporterId,
    locationId,
    materialId,
    operatorId,
    tollPlazaId,
  ]);

  const summary = useMemo(() => {
    const vehicleSet = new Set<string>();
    let grossKg = 0;
    let tareKg = 0;
    let netKg = 0;
    let charge1 = 0;
    let charge2 = 0;
    let totalCharge = 0;

    for (const e of filteredEntries) {
      vehicleSet.add(e.normalizedVehicleNumber);
      grossKg += e.grossWeightKg ?? 0;
      tareKg += e.tareWeightKg ?? 0;
      netKg += e.netWeightKg ?? 0;
      charge1 += e.charge1 ?? 0;
      charge2 += e.charge2 ?? 0;
      totalCharge += e.totalCharge ?? 0;
    }

    return {
      totalEntries: filteredEntries.length,
      uniqueVehicles: vehicleSet.size,
      grossWeight: kgToUnit(grossKg, unit),
      tareWeight: kgToUnit(tareKg, unit),
      netWeight: kgToUnit(netKg, unit),
      charge1,
      charge2,
      totalCharge,
    };
  }, [filteredEntries, unit]);

  const groupedRows = useMemo<GroupedRow[]>(() => {
    const map = new Map<
      string,
      {
        label: string;
        entries: number;
        vehicles: Set<string>;
        grossKg: number;
        tareKg: number;
        netKg: number;
        charge1: number;
        charge2: number;
        totalCharge: number;
      }
    >();

    for (const e of filteredEntries) {
      let key = '';
      let label = '';

      switch (reportType) {
        case 'daily':
          key = e.entryDate;
          label = formatDateDDMMYYYY(e.entryDate);
          break;
        case 'weekly':
          key = getStartOfWeekKolkata(e.entryDate);
          label = `Week of ${formatDateDDMMYYYY(key)}`;
          break;
        case 'monthly':
          key = e.entryDate.slice(0, 7);
          label = key;
          break;
        case 'vehicle':
        case 'grossWeight':
        case 'netWeight':
        case 'transportCharges':
          key = e.normalizedVehicleNumber;
          label = e.vehicleNumber;
          break;
        case 'supplier':
          key = e.supplierId || '__unspecified__';
          label = e.supplierName || '(Not Specified)';
          break;
        case 'transporter':
          key = e.transporterId || '__unspecified__';
          label = e.transporterName || '(Not Specified)';
          break;
        case 'location':
          key = e.locationId || '__unspecified__';
          label = e.locationName || '(Not Specified)';
          break;
        case 'material':
          key = e.materialId || '__unspecified__';
          label = e.materialName || '(Not Specified)';
          break;
        case 'operator':
          key = e.operatorId || '__unspecified__';
          label = e.operatorName || '(Not Specified)';
          break;
        case 'tollPlaza':
          key = e.tollPlazaId || '__unspecified__';
          label = e.tollPlazaName || '(Not Specified)';
          break;
      }

      const curr = map.get(key) ?? {
        label,
        entries: 0,
        vehicles: new Set<string>(),
        grossKg: 0,
        tareKg: 0,
        netKg: 0,
        charge1: 0,
        charge2: 0,
        totalCharge: 0,
      };
      curr.entries += 1;
      curr.vehicles.add(e.normalizedVehicleNumber);
      curr.grossKg += e.grossWeightKg ?? 0;
      curr.tareKg += e.tareWeightKg ?? 0;
      curr.netKg += e.netWeightKg ?? 0;
      curr.charge1 += e.charge1 ?? 0;
      curr.charge2 += e.charge2 ?? 0;
      curr.totalCharge += e.totalCharge ?? 0;
      map.set(key, curr);
    }

    const list: GroupedRow[] = Array.from(map.entries()).map(([key, v]) => ({
      key,
      label: v.label,
      entries: v.entries,
      uniqueVehicles: v.vehicles.size,
      grossWeight: kgToUnit(v.grossKg, unit),
      tareWeight: kgToUnit(v.tareKg, unit),
      netWeight: kgToUnit(v.netKg, unit),
      charge1: Math.round(v.charge1 * 100) / 100,
      charge2: Math.round(v.charge2 * 100) / 100,
      totalCharge: Math.round(v.totalCharge * 100) / 100,
    }));

    return list.sort((a, b) => {
      if (reportType === 'grossWeight') return b.grossWeight - a.grossWeight;
      if (reportType === 'netWeight') return b.netWeight - a.netWeight;
      if (reportType === 'transportCharges') return b.totalCharge - a.totalCharge;
      if (reportType === 'daily' || reportType === 'weekly' || reportType === 'monthly') {
        return b.key.localeCompare(a.key);
      }
      return b.entries - a.entries;
    });
  }, [filteredEntries, reportType, unit]);

  const activeReportTitle =
    REPORT_TYPES.find((r) => r.id === reportType)?.label ?? 'Transport Report';

  const exportRows = useMemo(
    () =>
      groupedRows.map((r) => ({
        Group: r.label,
        Entries: r.entries,
        'Unique Vehicles': r.uniqueVehicles,
        [`Gross Weight (${unit})`]: r.grossWeight,
        [`Tare Weight (${unit})`]: r.tareWeight,
        [`Net Weight (${unit})`]: r.netWeight,
        'Charge 1 (INR)': r.charge1,
        'Charge 2 (INR)': r.charge2,
        'Total Charge (INR)': r.totalCharge,
      })),
    [groupedRows, unit]
  );

  const handleExportPDF = () => {
    const headers = [
      'Group',
      'Entries',
      'Vehicles',
      `Gross (${unit})`,
      `Tare (${unit})`,
      `Net (${unit})`,
      'Charge 1',
      'Charge 2',
      'Total Charge',
    ];
    const body = groupedRows.map((r) => [
      r.label,
      r.entries,
      r.uniqueVehicles,
      r.grossWeight,
      r.tareWeight,
      r.netWeight,
      r.charge1.toFixed(2),
      r.charge2.toFixed(2),
      r.totalCharge.toFixed(2),
    ]);
    const filterInfo = `Date Range: ${startDate ? formatDateDDMMYYYY(startDate) : 'All'} to ${endDate ? formatDateDDMMYYYY(endDate) : 'All'} | Unit: ${unit}`;
    const summaryLines = [
      `Total Entries: ${summary.totalEntries}`,
      `Unique Vehicles: ${summary.uniqueVehicles}`,
      `Net Weight: ${formatWeight(summary.netWeight, unit)}`,
      `Total Charges: INR ${summary.totalCharge.toFixed(2)}`,
    ];
    exportReportToPDF(
      activeReportTitle,
      filterInfo,
      headers,
      body,
      summaryLines,
      `ctc-${reportType}-report.pdf`
    );
  };

  const resetFilters = () => {
    setStartDate('');
    setEndDate('');
    setVehicleFilter('');
    setRstFilter('');
    setSupplierId('');
    setTransporterId('');
    setLocationId('');
    setMaterialId('');
    setOperatorId('');
    setTollPlazaId('');
  };

  return (
    <div className="space-y-6">
      {/* Report Selector & Export Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 no-print">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Report Type</label>
              <select
                value={reportType}
                onChange={(e) => setReportType(e.target.value as ReportType)}
                className="px-3 py-2 text-sm font-medium border border-slate-300 rounded-lg bg-white text-slate-900"
              >
                {REPORT_TYPES.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">
                Reporting Unit
              </label>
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
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={groupedRows.length === 0}
              onClick={() =>
                exportGenericToExcel(exportRows, activeReportTitle, `ctc-${reportType}-report.xlsx`)
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-40"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
              Excel
            </button>
            <button
              type="button"
              disabled={groupedRows.length === 0}
              onClick={() => exportRowsToCSV(exportRows, `ctc-${reportType}-report.csv`)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-40"
            >
              <Download className="w-3.5 h-3.5 text-blue-800" />
              CSV
            </button>
            <button
              type="button"
              disabled={groupedRows.length === 0}
              onClick={handleExportPDF}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-40"
            >
              <FileText className="w-3.5 h-3.5 text-red-700" />
              PDF
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800"
            >
              <Printer className="w-3.5 h-3.5" />
              Print
            </button>
          </div>
        </div>

        {/* All 10 Filters */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 pt-2 border-t border-slate-100">
          <div>
            <label className="block text-[11px] text-slate-500 mb-1">Start Date</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-500 mb-1">End Date</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-500 mb-1">Vehicle Number</label>
            <input
              type="text"
              value={vehicleFilter}
              onChange={(e) => setVehicleFilter(e.target.value)}
              placeholder="e.g. MH12"
              className="w-full px-2.5 py-1.5 text-xs font-mono-tabular border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-500 mb-1">RST Number</label>
            <input
              type="text"
              value={rstFilter}
              onChange={(e) => setRstFilter(e.target.value)}
              placeholder="e.g. RST001"
              className="w-full px-2.5 py-1.5 text-xs font-mono-tabular border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-500 mb-1">Toll Plaza</label>
            <select
              value={tollPlazaId}
              onChange={(e) => setTollPlazaId(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
            >
              <option value="">All Toll Plazas</option>
              {masterData.tollPlazas.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-slate-500 mb-1">Supplier</label>
            <select
              value={supplierId}
              onChange={(e) => setSupplierId(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
            >
              <option value="">All Suppliers</option>
              {masterData.suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-slate-500 mb-1">Transporter</label>
            <select
              value={transporterId}
              onChange={(e) => setTransporterId(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
            >
              <option value="">All Transporters</option>
              {masterData.transporters.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-slate-500 mb-1">Location</label>
            <select
              value={locationId}
              onChange={(e) => setLocationId(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
            >
              <option value="">All Locations</option>
              {masterData.locations.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-slate-500 mb-1">Material</label>
            <select
              value={materialId}
              onChange={(e) => setMaterialId(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
            >
              <option value="">All Materials</option>
              {masterData.materials.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-end gap-2">
            <div className="flex-1">
              <label className="block text-[11px] text-slate-500 mb-1">Operator</label>
              <select
                value={operatorId}
                onChange={(e) => setOperatorId(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
              >
                <option value="">All Operators</option>
                {masterData.operators.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={resetFilters}
              className="px-3 py-1.5 text-xs font-medium text-slate-600 border border-slate-300 rounded-lg hover:bg-slate-50"
            >
              Reset
            </button>
          </div>
        </div>
      </div>

      {/* Report Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
        {[
          { label: 'Total Entries', value: summary.totalEntries.toLocaleString('en-IN') },
          { label: 'Unique Vehicles', value: summary.uniqueVehicles.toLocaleString('en-IN') },
          { label: `Gross (${unit})`, value: formatWeight(summary.grossWeight, unit) },
          { label: `Tare (${unit})`, value: formatWeight(summary.tareWeight, unit) },
          { label: `Net (${unit})`, value: formatWeight(summary.netWeight, unit), blue: true },
          { label: 'Charge 1', value: formatINR(summary.charge1) },
          { label: 'Charge 2', value: formatINR(summary.charge2) },
          { label: 'Total Charges', value: formatINR(summary.totalCharge), blue: true },
        ].map((item) => (
          <div key={item.label} className="bg-white border border-slate-200 rounded-xl p-3.5">
            <div className="text-[11px] text-slate-500">{item.label}</div>
            <div
              className={`mt-1 text-sm font-mono-tabular font-bold truncate ${
                item.blue ? 'text-blue-900' : 'text-slate-900'
              }`}
            >
              {item.value}
            </div>
          </div>
        ))}
      </div>

      {/* Visual Breakdown Chart */}
      {groupedRows.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 no-print">
          <h3 className="font-display text-sm font-semibold text-slate-900 mb-4">
            {activeReportTitle} — Top Breakdown
          </h3>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={groupedRows.slice(0, 12)}
                margin={{ top: 8, right: 16, left: 0, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip />
                <Bar
                  dataKey={
                    reportType === 'transportCharges'
                      ? 'totalCharge'
                      : reportType === 'grossWeight'
                        ? 'grossWeight'
                        : 'netWeight'
                  }
                  name={
                    reportType === 'transportCharges'
                      ? 'Total Charge (INR)'
                      : reportType === 'grossWeight'
                        ? `Gross Weight (${unit})`
                        : `Net Weight (${unit})`
                  }
                  fill="#1e3a8a"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Report Data Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="font-display text-base font-semibold text-slate-900">
            {activeReportTitle}
          </h3>
          <span className="text-xs text-slate-500">
            {groupedRows.length} group{groupedRows.length === 1 ? '' : 's'}
          </span>
        </div>
        {groupedRows.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No matching transport records for the selected report filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 font-semibold whitespace-nowrap">Category / Period</th>
                  <th className="px-4 py-3 font-semibold text-right whitespace-nowrap">Entries</th>
                  <th className="px-4 py-3 font-semibold text-right whitespace-nowrap">
                    Unique Vehicles
                  </th>
                  <th className="px-4 py-3 font-semibold text-right whitespace-nowrap">
                    Gross ({unit})
                  </th>
                  <th className="px-4 py-3 font-semibold text-right whitespace-nowrap">
                    Tare ({unit})
                  </th>
                  <th className="px-4 py-3 font-semibold text-right whitespace-nowrap">
                    Net ({unit})
                  </th>
                  <th className="px-4 py-3 font-semibold text-right whitespace-nowrap">Charge 1</th>
                  <th className="px-4 py-3 font-semibold text-right whitespace-nowrap">Charge 2</th>
                  <th className="px-4 py-3 font-semibold text-right whitespace-nowrap">
                    Total Charges
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {groupedRows.map((row) => (
                  <tr key={row.key} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-medium text-slate-900 whitespace-nowrap">
                      {row.label}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono-tabular whitespace-nowrap">
                      {row.entries}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono-tabular whitespace-nowrap">
                      {row.uniqueVehicles}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono-tabular whitespace-nowrap">
                      {formatWeight(row.grossWeight, unit)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono-tabular whitespace-nowrap">
                      {formatWeight(row.tareWeight, unit)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono-tabular font-semibold text-blue-900 whitespace-nowrap">
                      {formatWeight(row.netWeight, unit)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono-tabular whitespace-nowrap">
                      {formatINR(row.charge1)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono-tabular whitespace-nowrap">
                      {formatINR(row.charge2)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono-tabular font-semibold whitespace-nowrap">
                      {formatINR(row.totalCharge)}
                    </td>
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
