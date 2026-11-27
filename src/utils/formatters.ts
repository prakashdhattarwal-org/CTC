import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { Timestamp } from 'firebase/firestore';
import type { VehicleEntry, WeightUnit } from '@/src/types';

export const BUSINESS_TIMEZONE = 'Asia/Kolkata';

/**
 * Normalize RST numbers: uppercase, trim, collapse spaces, replace spaces with empty string,
 * allow only [A-Z0-9_-] so it is safe as a Firestore document ID.
 */
export function normalizeRstNumber(value: string): string {
  return value
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '')
    .replace(/[^A-Z0-9_-]/g, '');
}

/**
 * Normalize Vehicle Number for indexing and search:
 * uppercase, trim, remove spaces, keep alphanumeric and hyphens.
 */
export function normalizeVehicleNumber(value: string): string {
  return value
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '')
    .replace(/[^A-Z0-9-]/g, '');
}

export function formatVehicleNumberDisplay(value: string): string {
  return value.trim().toUpperCase().replace(/\s+/g, ' ');
}

export function normalizeMasterName(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

/**
 * Generate a safe Firestore ID matching ^[a-zA-Z0-9_-]+$
 */
export function generateSafeId(prefix = 'id'): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
  return `${prefix}_${rand}`;
}

/**
 * Precise weight conversion and Net Weight calculation avoiding IEEE 754 drift.
 * 1 Ton = 1000 KG. Calculations scaled to integer grams (x1000 for KG, x1,000,000 for Ton)
 * or thousandths of a KG.
 */
export function calculateWeights(
  grossInput: number,
  tareInput: number,
  unit: WeightUnit
): {
  grossWeight: number;
  tareWeight: number;
  netWeight: number;
  grossWeightKg: number;
  tareWeightKg: number;
  netWeightKg: number;
} {
  const safeGross = Number.isFinite(grossInput) && grossInput >= 0 ? grossInput : 0;
  const safeTare = Number.isFinite(tareInput) && tareInput >= 0 ? tareInput : 0;

  // Scale by 1000 to avoid decimal inaccuracies up to 3 decimal places (grams in KG, KG in Ton)
  const scale = 1000;
  const grossScaled = Math.round(safeGross * scale);
  const tareScaled = Math.round(safeTare * scale);
  const netScaled = Math.max(0, grossScaled - tareScaled);

  const grossWeight = grossScaled / scale;
  const tareWeight = tareScaled / scale;
  const netWeight = netScaled / scale;

  if (unit === 'Ton') {
    // 1 Ton = 1000 KG; since already scaled by 1000, grossScaled IS exact KG
    return {
      grossWeight,
      tareWeight,
      netWeight,
      grossWeightKg: grossScaled,
      tareWeightKg: tareScaled,
      netWeightKg: netScaled,
    };
  }

  return {
    grossWeight,
    tareWeight,
    netWeight,
    grossWeightKg: grossWeight,
    tareWeightKg: tareWeight,
    netWeightKg: netWeight,
  };
}

export function calculateOptionalWeights(
  grossInput: number | null | undefined,
  tareInput: number | null | undefined,
  unit: WeightUnit
): {
  grossWeight: number | null;
  tareWeight: number | null;
  netWeight: number | null;
  grossWeightKg: number | null;
  tareWeightKg: number | null;
  netWeightKg: number | null;
} {
  const scale = 1000;
  const hasGross = typeof grossInput === 'number' && Number.isFinite(grossInput) && grossInput >= 0;
  const hasTare = typeof tareInput === 'number' && Number.isFinite(tareInput) && tareInput >= 0;

  const grossScaled = hasGross ? Math.round(grossInput * scale) : null;
  const tareScaled = hasTare ? Math.round(tareInput * scale) : null;
  const hasNet = grossScaled !== null && tareScaled !== null && tareScaled <= grossScaled;
  const netScaled = hasNet ? grossScaled - tareScaled : null;

  const grossWeight = grossScaled !== null ? grossScaled / scale : null;
  const tareWeight = tareScaled !== null ? tareScaled / scale : null;
  const netWeight = netScaled !== null ? netScaled / scale : null;

  if (unit === 'Ton') {
    return {
      grossWeight,
      tareWeight,
      netWeight,
      grossWeightKg: grossScaled,
      tareWeightKg: tareScaled,
      netWeightKg: netScaled,
    };
  }

  return {
    grossWeight,
    tareWeight,
    netWeight,
    grossWeightKg: grossWeight,
    tareWeightKg: tareWeight,
    netWeightKg: netWeight,
  };
}

export function calculateCharges(charge1Input: number, charge2Input: number): {
  charge1: number;
  charge2: number;
  totalCharge: number;
} {
  const c1 = Math.round((Number.isFinite(charge1Input) && charge1Input >= 0 ? charge1Input : 0) * 100);
  const c2 = Math.round((Number.isFinite(charge2Input) && charge2Input >= 0 ? charge2Input : 0) * 100);
  return {
    charge1: c1 / 100,
    charge2: c2 / 100,
    totalCharge: (c1 + c2) / 100,
  };
}

export function calculateOptionalCharges(
  charge1Input: number | null | undefined,
  charge2Input: number | null | undefined
): {
  charge1: number | null;
  charge2: number | null;
  totalCharge: number | null;
} {
  const hasC1 = typeof charge1Input === 'number' && Number.isFinite(charge1Input) && charge1Input >= 0;
  const hasC2 = typeof charge2Input === 'number' && Number.isFinite(charge2Input) && charge2Input >= 0;

  const c1Paise = hasC1 ? Math.round(charge1Input * 100) : null;
  const c2Paise = hasC2 ? Math.round(charge2Input * 100) : null;

  if (c1Paise === null && c2Paise === null) {
    return { charge1: null, charge2: null, totalCharge: null };
  }

  const totalPaise = (c1Paise ?? 0) + (c2Paise ?? 0);
  return {
    charge1: c1Paise !== null ? c1Paise / 100 : null,
    charge2: c2Paise !== null ? c2Paise / 100 : null,
    totalCharge: totalPaise / 100,
  };
}

export function formatWeight(value: number | null | undefined, unit: WeightUnit): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: unit === 'Ton' ? 2 : 0,
    maximumFractionDigits: 3,
  }).format(value);
  return `${formatted} ${unit}`;
}

export function kgToUnit(kg: number, unit: WeightUnit): number {
  if (unit === 'Ton') {
    return Math.round(kg) / 1000;
  }
  return Math.round(kg * 1000) / 1000;
}

export function formatINR(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) return '—';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

/**
 * Get current date and time in Asia/Kolkata timezone.
 */
export function getNowInKolkata(): { entryDate: string; entryTime: string } {
  const now = new Date();
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: BUSINESS_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now);

  const map: Record<string, string> = {};
  for (const p of parts) {
    map[p.type] = p.value;
  }

  const hour = map.hour === '24' ? '00' : map.hour;
  return {
    entryDate: `${map.year}-${map.month}-${map.day}`,
    entryTime: `${hour}:${map.minute}`,
  };
}

/**
 * Convert YYYY-MM-DD + HH:mm in Asia/Kolkata (+05:30) to epoch ms.
 */
export function toKolkataTimestamp(entryDate: string, entryTime: string): number {
  const safeTime = entryTime && /^\d{2}:\d{2}$/.test(entryTime) ? entryTime : '00:00';
  const iso = `${entryDate}T${safeTime}:00+05:30`;
  const parsed = Date.parse(iso);
  return Number.isNaN(parsed) ? Date.now() : parsed;
}

/**
 * Format YYYY-MM-DD as DD-MM-YYYY for display.
 */
export function formatDateDDMMYYYY(yyyyMmDd: string): string {
  if (!yyyyMmDd) return '—';
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(yyyyMmDd);
  if (!match) return yyyyMmDd;
  return `${match[3]}-${match[2]}-${match[1]}`;
}

export function formatDateSlashDDMMYYYY(yyyyMmDd?: string | null): string {
  if (!yyyyMmDd) return '';
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(yyyyMmDd.trim());
  if (!match) return yyyyMmDd.trim();
  return `${match[3]}/${match[2]}/${match[1]}`;
}

export function formatTimestampKolkata(ts?: Timestamp | null): string {
  if (!ts) return '—';
  try {
    const date = typeof ts.toDate === 'function' ? ts.toDate() : new Date();
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: BUSINESS_TIMEZONE,
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(date);
  } catch {
    return '—';
  }
}

export function getStartOfWeekKolkata(dateStr: string): string {
  const ts = toKolkataTimestamp(dateStr, '00:00');
  const d = new Date(ts);
  // Get day of week in UTC adjusted by +05:30
  const istDate = new Date(ts + 5.5 * 60 * 60 * 1000);
  const day = istDate.getUTCDay(); // 0=Sun..6=Sat
  const diff = day === 0 ? 6 : day - 1; // Monday start
  istDate.setUTCDate(istDate.getUTCDate() - diff);
  const y = istDate.getUTCFullYear();
  const m = String(istDate.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(istDate.getUTCDate()).padStart(2, '0');
  void d;
  return `${y}-${m}-${dd}`;
}

/**
 * Export records to Excel (.xlsx)
 */
export function exportEntriesToExcel(entries: VehicleEntry[], filename = 'ctc-vehicle-records.xlsx') {
  const rows = entries.map((e) => ({
    'Entry ID': e.id,
    'Entry Date': formatDateDDMMYYYY(e.entryDate),
    'Entry Time': e.entryTime,
    'Toll Plaza': e.tollPlazaName || '',
    'RST Number': e.rstNumber,
    'Vehicle Number': e.vehicleNumber,
    Supplier: e.supplierName || '',
    Transporter: e.transporterName || '',
    Location: e.locationName || '',
    Material: e.materialName || '',
    'Gross Weight': e.grossWeight ?? '',
    'Gross Weight Date': e.grossWeightDate ? formatDateDDMMYYYY(e.grossWeightDate) : '',
    'Gross Weight Time': e.grossWeightTime || '',
    'Tare Weight': e.tareWeight ?? '',
    'Tare Weight Date': e.tareWeightDate ? formatDateDDMMYYYY(e.tareWeightDate) : '',
    'Tare Weight Time': e.tareWeightTime || '',
    'Net Weight': e.netWeight ?? '',
    Unit: e.weightUnit,
    'Net Weight (KG)': e.netWeightKg ?? '',
    'Charge 1 (INR)': e.charge1 ?? '',
    'Charge 2 (INR)': e.charge2 ?? '',
    'Total Charge (INR)': e.totalCharge ?? '',
    Operator: e.operatorName || '',
    'Created By': e.createdByName,
    Status: e.status,
  }));

  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Vehicle Records');
  XLSX.writeFile(wb, filename);
}

/**
 * Export generic tabular rows to Excel (.xlsx)
 */
export function exportGenericToExcel(
  rows: Record<string, string | number>[],
  sheetName: string,
  filename: string
) {
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  XLSX.writeFile(wb, filename);
}

/**
 * Export records to CSV
 */
export function exportRowsToCSV(
  rows: Record<string, string | number>[],
  filename = 'ctc-export.csv'
) {
  if (rows.length === 0) return;
  const headers = Object.keys(rows[0]);
  const escape = (val: string | number) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvContent = [
    headers.map(escape).join(','),
    ...rows.map((row) => headers.map((h) => escape(row[h])).join(',')),
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function entriesToExportRows(entries: VehicleEntry[]): Record<string, string | number>[] {
  return entries.map((e) => ({
    'Entry Date': formatDateDDMMYYYY(e.entryDate),
    'Entry Time': e.entryTime,
    'Toll Plaza': e.tollPlazaName || '',
    'RST Number': e.rstNumber,
    'Vehicle Number': e.vehicleNumber,
    Supplier: e.supplierName || '',
    Transporter: e.transporterName || '',
    Location: e.locationName || '',
    Material: e.materialName || '',
    'Gross Weight': e.grossWeight !== null && e.grossWeight !== undefined ? `${e.grossWeight} ${e.weightUnit}` : '',
    'Tare Weight': e.tareWeight !== null && e.tareWeight !== undefined ? `${e.tareWeight} ${e.weightUnit}` : '',
    'Net Weight': e.netWeight !== null && e.netWeight !== undefined ? `${e.netWeight} ${e.weightUnit}` : '',
    'Charge 1': e.charge1 ?? '',
    'Charge 2': e.charge2 ?? '',
    'Total Charge': e.totalCharge ?? '',
    Operator: e.operatorName || '',
    'Created By': e.createdByName,
  }));
}

/**
 * Export report to formatted PDF
 */
export function exportReportToPDF(
  title: string,
  subtitle: string,
  headers: string[],
  bodyRows: (string | number)[][],
  summaryLines: string[],
  filename = 'ctc-report.pdf'
) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 297, 22, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.text('CTC TRANSPORT MANAGEMENT SYSTEM', 14, 10);
  doc.setFontSize(10);
  doc.text(title, 14, 17);

  doc.setTextColor(51, 65, 85);
  doc.setFontSize(9);
  doc.text(subtitle, 14, 29);

  let startY = 34;
  if (summaryLines.length > 0) {
    doc.setFontSize(8.5);
    doc.text(summaryLines.join('   |   '), 14, 34);
    startY = 39;
  }

  autoTable(doc, {
    startY,
    head: [headers],
    body: bodyRows,
    styles: { fontSize: 7.5, cellPadding: 2 },
    headStyles: { fillColor: [30, 58, 138], textColor: 255 },
    alternateRowStyles: { fillColor: [248, 250, 252] },
  });

  doc.save(filename);
}
