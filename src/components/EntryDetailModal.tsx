import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, FileText, History, Pencil, Printer, RefreshCw, X } from 'lucide-react';
import { useData } from '@/src/context/DataContext';
import { DotMatrixPrint } from '@/src/components/DotMatrixPrint';
import type { VehicleEntry } from '@/src/types';
import {
  formatDateDDMMYYYY,
  formatDateSlashDDMMYYYY,
  formatINR,
  formatTimestampKolkata,
  formatWeight,
} from '@/src/utils/formatters';

interface EntryDetailModalProps {
  entry: VehicleEntry | null;
  canEdit: boolean;
  onClose: () => void;
  onEdit?: (entry: VehicleEntry) => void;
}

export const EntryDetailModal: React.FC<EntryDetailModalProps> = ({
  entry,
  canEdit,
  onClose,
  onEdit,
}) => {
  const { printConfig } = useData();
  const [dmState, setDmState] = useState<{
    open: boolean;
    isReprint: boolean;
    forcePreview: boolean;
  }>({
    open: false,
    isReprint: false,
    forcePreview: false,
  });

  if (!entry) return null;

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        role="dialog"
        aria-modal="true"
      >
        <div className="max-w-2xl w-full bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden max-h-[90vh] flex flex-col">
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Vehicle Entry · {entry.vehicleNumber}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                RST {entry.rstNumber} · Entry ID {entry.id} ·{' '}
                <span className={entry.status === 'active' ? 'text-emerald-700' : 'text-amber-700'}>
                  {entry.status === 'active' ? 'Active' : 'Archived'}
                </span>
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-200/60"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-6 overflow-y-auto space-y-6 text-sm">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              <div>
                <div className="text-xs text-slate-500">Entry Date & Time</div>
                <div className="font-medium text-slate-900 mt-0.5 tabular-nums">
                  {formatDateDDMMYYYY(entry.entryDate)} · {entry.entryTime} IST
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Toll Plaza</div>
                <div className="font-medium text-slate-900 mt-0.5">
                  {entry.tollPlazaName || '—'}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">RST Number</div>
                <div className="font-mono-tabular font-semibold text-blue-900 mt-0.5">
                  {entry.rstNumber}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Supplier</div>
                <div className="font-medium text-slate-900 mt-0.5">
                  {entry.supplierName || '—'}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Transporter</div>
                <div className="font-medium text-slate-900 mt-0.5">
                  {entry.transporterName || '—'}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Location</div>
                <div className="font-medium text-slate-900 mt-0.5">
                  {entry.locationName || '—'}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Material</div>
                <div className="font-medium text-slate-900 mt-0.5">
                  {entry.materialName || '—'}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Operator</div>
                <div className="font-medium text-slate-900 mt-0.5">
                  {entry.operatorName || '—'}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Created By</div>
                <div className="font-medium text-slate-900 mt-0.5">{entry.createdByName}</div>
              </div>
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
                <div className="text-base font-mono-tabular font-bold text-blue-900 mt-0.5">
                  {formatWeight(entry.netWeight, entry.weightUnit)}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4 border border-slate-200 rounded-lg p-4">
              <div>
                <div className="text-xs text-slate-500">Charge 1</div>
                <div className="font-mono-tabular font-medium text-slate-900 mt-0.5">
                  {formatINR(entry.charge1)}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Charge 2</div>
                <div className="font-mono-tabular font-medium text-slate-900 mt-0.5">
                  {formatINR(entry.charge2)}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Total Charge</div>
                <div className="font-mono-tabular font-bold text-slate-900 mt-0.5">
                  {formatINR(entry.totalCharge)}
                </div>
              </div>
            </div>

            <div className="text-xs text-slate-500 flex flex-wrap gap-x-4 gap-y-1">
              <span>Created: {formatTimestampKolkata(entry.createdAt)}</span>
              <span>Last Updated: {formatTimestampKolkata(entry.updatedAt)}</span>
              <span>Updated By: {entry.updatedByName}</span>
            </div>
          </div>

          <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
            <Link
              to={`/?search=${encodeURIComponent(entry.normalizedVehicleNumber)}`}
              onClick={onClose}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-800 hover:text-blue-950"
            >
              <History className="w-4 h-4" />
              View Vehicle History
            </Link>

            <div className="flex flex-wrap items-center gap-2">
              {canEdit && onEdit && (
                <button
                  type="button"
                  onClick={() => onEdit(entry)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Edit
                </button>
              )}
              <button
                type="button"
                onClick={() => setDmState({ open: true, isReprint: false, forcePreview: false })}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800"
              >
                <Printer className="w-3.5 h-3.5" />
                Print Dot Matrix
              </button>
              <button
                type="button"
                onClick={() => setDmState({ open: true, isReprint: false, forcePreview: true })}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100"
              >
                <Eye className="w-3.5 h-3.5" />
                Print Preview
              </button>
              <Link
                to={`/receipt/${entry.id}`}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-medium text-white bg-blue-900 rounded-lg hover:bg-blue-800"
              >
                <FileText className="w-3.5 h-3.5" />
                Print A4
              </Link>
              <button
                type="button"
                onClick={() => setDmState({ open: true, isReprint: true, forcePreview: false })}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Print Again
              </button>
            </div>
          </div>
        </div>
      </div>

      <DotMatrixPrint
        open={dmState.open}
        entry={entry}
        printConfig={printConfig}
        isReprint={dmState.isReprint}
        forcePreview={dmState.forcePreview}
        onClose={() => setDmState((prev) => ({ ...prev, open: false }))}
      />
    </>
  );
};
