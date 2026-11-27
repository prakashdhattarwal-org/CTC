import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Eye, FileText, Printer, RefreshCw } from 'lucide-react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '@/src/firebase/firebaseConfig';
import { useData } from '@/src/context/DataContext';
import { PrintableReceipt } from '@/src/components/PrintableReceipt';
import { DotMatrixPrint } from '@/src/components/DotMatrixPrint';
import type { VehicleEntry } from '@/src/types';

export const ReceiptPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { entries, printConfig } = useData();
  const [entry, setEntry] = useState<VehicleEntry | null>(null);
  const [loading, setLoading] = useState(true);
  const [dmState, setDmState] = useState<{
    open: boolean;
    isReprint: boolean;
    forcePreview: boolean;
  }>({
    open: false,
    isReprint: false,
    forcePreview: false,
  });

  useEffect(() => {
    if (!id) {
      setLoading(false);
      return;
    }
    const cached = entries.find((e) => e.id === id);
    if (cached) {
      setEntry(cached);
      setLoading(false);
      return;
    }

    getDoc(doc(db, 'vehicleEntries', id))
      .then((snap) => {
        if (snap.exists()) {
          setEntry(snap.data() as VehicleEntry);
        }
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [id, entries]);

  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/records"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Vehicle Records
        </Link>

        {entry && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setDmState({ open: true, isReprint: false, forcePreview: false })}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-medium rounded-lg"
            >
              <Printer className="w-4 h-4" />
              Print Dot Matrix
            </button>
            <button
              type="button"
              onClick={() => setDmState({ open: true, isReprint: false, forcePreview: true })}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs sm:text-sm font-medium rounded-lg"
            >
              <Eye className="w-4 h-4" />
              Print Preview
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-900 hover:bg-blue-800 text-white text-xs sm:text-sm font-medium rounded-lg"
            >
              <FileText className="w-4 h-4" />
              Print A4
            </button>
            <button
              type="button"
              onClick={() => setDmState({ open: true, isReprint: true, forcePreview: false })}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-medium rounded-lg"
            >
              <RefreshCw className="w-4 h-4" />
              Print Again
            </button>
          </div>
        )}
      </div>

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
          Loading receipt...
        </div>
      ) : entry ? (
        <>
          <PrintableReceipt entry={entry} showPrintButton={false} />
          <DotMatrixPrint
            open={dmState.open}
            entry={entry}
            printConfig={printConfig}
            isReprint={dmState.isReprint}
            forcePreview={dmState.forcePreview}
            onClose={() => setDmState((prev) => ({ ...prev, open: false }))}
          />
        </>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
          Receipt not found for entry ID "{id}".
        </div>
      )}
    </div>
  );
};
