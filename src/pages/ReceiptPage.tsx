import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '@/src/firebase/firebaseConfig';
import { useData } from '@/src/context/DataContext';
import { PrintableReceipt } from '@/src/components/PrintableReceipt';
import type { VehicleEntry } from '@/src/types';

export const ReceiptPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { entries } = useData();
  const [entry, setEntry] = useState<VehicleEntry | null>(null);
  const [loading, setLoading] = useState(true);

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
      <div className="no-print">
        <Link
          to="/records"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Vehicle Records
        </Link>
      </div>

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
          Loading receipt...
        </div>
      ) : entry ? (
        <PrintableReceipt entry={entry} />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
          Receipt not found for entry ID "{id}".
        </div>
      )}
    </div>
  );
};
