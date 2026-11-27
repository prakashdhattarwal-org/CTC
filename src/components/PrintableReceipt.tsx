import React from 'react';
import { Printer } from 'lucide-react';
import { CtcLogo } from '@/src/components/CtcLogo';
import type { VehicleEntry } from '@/src/types';
import {
  formatDateDDMMYYYY,
  formatDateSlashDDMMYYYY,
  formatINR,
  formatWeight,
} from '@/src/utils/formatters';

interface PrintableReceiptProps {
  entry: VehicleEntry;
  showPrintButton?: boolean;
}

export const PrintableReceipt: React.FC<PrintableReceiptProps> = ({
  entry,
  showPrintButton = true,
}) => {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 max-w-3xl mx-auto print:border-0 print:p-0 print:max-w-none">
      {showPrintButton && (
        <div className="flex justify-end mb-6 no-print">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 text-white text-sm font-medium rounded-lg hover:bg-slate-800 whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            Print Receipt
          </button>
        </div>
      )}

      {/* Receipt Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b-2 border-slate-900">
        <CtcLogo />
        <div className="sm:text-right">
          <div className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
            Transport & Weighbridge Receipt
          </div>
          <div className="text-sm font-mono-tabular font-semibold text-slate-900 mt-0.5">
            Entry ID: {entry.id}
          </div>
          <div className="text-xs text-slate-500 mt-0.5">
            Date: {formatDateDDMMYYYY(entry.entryDate)} · Time: {entry.entryTime} IST
          </div>
        </div>
      </div>

      {/* Primary Identifiers */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 py-5 border-b border-slate-200">
        <div>
          <div className="text-xs text-slate-500">Vehicle Number</div>
          <div className="text-lg font-mono-tabular font-bold text-slate-900 mt-0.5">
            {entry.vehicleNumber}
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-500">RST Number</div>
          <div className="text-lg font-mono-tabular font-bold text-blue-900 mt-0.5">
            {entry.rstNumber}
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-500">Toll Plaza</div>
          <div className="text-base font-semibold text-slate-900 mt-0.5">
            {entry.tollPlazaName || '—'}
          </div>
        </div>
      </div>

      {/* Party & Route Details */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-5 border-b border-slate-200 text-sm">
        <div>
          <div className="text-xs text-slate-500">Supplier</div>
          <div className="font-medium text-slate-900 mt-0.5">{entry.supplierName || '—'}</div>
        </div>
        <div>
          <div className="text-xs text-slate-500">Transporter</div>
          <div className="font-medium text-slate-900 mt-0.5">{entry.transporterName || '—'}</div>
        </div>
        <div>
          <div className="text-xs text-slate-500">Location</div>
          <div className="font-medium text-slate-900 mt-0.5">{entry.locationName || '—'}</div>
        </div>
        <div>
          <div className="text-xs text-slate-500">Material</div>
          <div className="font-medium text-slate-900 mt-0.5">{entry.materialName || '—'}</div>
        </div>
      </div>

      {/* Weight Breakdown */}
      <div className="py-5 border-b border-slate-200">
        <div className="text-xs font-semibold text-slate-500 mb-3">
          Weighment Summary (Unit: {entry.weightUnit})
        </div>
        <div className="grid grid-cols-3 gap-4 bg-slate-50 border border-slate-200 rounded-lg p-4">
          <div>
            <div className="text-xs text-slate-500">Gross Weight</div>
            <div className="text-base font-mono-tabular font-semibold text-slate-900 mt-0.5">
              {formatWeight(entry.grossWeight, entry.weightUnit)}
            </div>
            {(entry.grossWeightDate || entry.grossWeightTime) && (
              <div className="text-[11px] font-mono-tabular text-slate-500 mt-0.5">
                {entry.grossWeightDate ? formatDateSlashDDMMYYYY(entry.grossWeightDate) : ''}{' '}
                {entry.grossWeightTime || ''}
              </div>
            )}
          </div>
          <div>
            <div className="text-xs text-slate-500">Tare Weight</div>
            <div className="text-base font-mono-tabular font-semibold text-slate-900 mt-0.5">
              {formatWeight(entry.tareWeight, entry.weightUnit)}
            </div>
            {(entry.tareWeightDate || entry.tareWeightTime) && (
              <div className="text-[11px] font-mono-tabular text-slate-500 mt-0.5">
                {entry.tareWeightDate ? formatDateSlashDDMMYYYY(entry.tareWeightDate) : ''}{' '}
                {entry.tareWeightTime || ''}
              </div>
            )}
          </div>
          <div>
            <div className="text-xs text-slate-500">Net Weight</div>
            <div className="text-lg font-mono-tabular font-bold text-blue-900 mt-0.5">
              {formatWeight(entry.netWeight, entry.weightUnit)}
            </div>
          </div>
        </div>
      </div>

      {/* Charges Breakdown */}
      <div className="py-5 border-b border-slate-200">
        <div className="text-xs font-semibold text-slate-500 mb-3">Transport Charges</div>
        <div className="space-y-2 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-slate-600">Charge 1</span>
            <span className="font-mono-tabular text-slate-900">{formatINR(entry.charge1)}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-600">Charge 2</span>
            <span className="font-mono-tabular text-slate-900">{formatINR(entry.charge2)}</span>
          </div>
          <div className="flex items-center justify-between pt-2 border-t border-slate-200 font-semibold text-base">
            <span className="text-slate-900">Total Transport Charge</span>
            <span className="font-mono-tabular text-slate-900">{formatINR(entry.totalCharge)}</span>
          </div>
        </div>
      </div>

      {/* Signatures & Metadata */}
      <div className="pt-6 grid grid-cols-1 sm:grid-cols-2 gap-6 text-xs text-slate-600">
        <div>
          <div>
            Operator: <span className="font-medium text-slate-900">{entry.operatorName || '—'}</span>
          </div>
          <div className="mt-1">
            Recorded By: <span className="font-medium text-slate-900">{entry.createdByName}</span>
          </div>
        </div>
        <div className="sm:text-right pt-6 sm:pt-0">
          <div className="inline-block border-t border-slate-400 pt-1 px-4 text-slate-700">
            Authorized Signatory · CTC Transport
          </div>
        </div>
      </div>
    </div>
  );
};
