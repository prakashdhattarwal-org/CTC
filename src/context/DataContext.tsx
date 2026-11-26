import React, { createContext, useContext, useEffect, useState } from 'react';
import { collection, doc, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '@/src/firebase/firebaseConfig';
import { handleFirestoreError, OperationType } from '@/src/firebase/errorHandler';
import { useAuth } from '@/src/context/AuthContext';
import { DEFAULT_APP_SETTINGS, DEFAULT_PRINT_CONFIG } from '@/src/services/settingsService';
import type {
  AppSettings,
  MasterCategory,
  MasterItem,
  PrintConfig,
  VehicleEntry,
  VehicleSummary,
} from '@/src/types';

interface MasterDataMap {
  tollPlazas: MasterItem[];
  suppliers: MasterItem[];
  transporters: MasterItem[];
  locations: MasterItem[];
  materials: MasterItem[];
  operators: MasterItem[];
}

interface DataContextValue {
  entries: VehicleEntry[];
  vehicles: VehicleSummary[];
  masterData: MasterDataMap;
  settings: AppSettings;
  printConfig: PrintConfig;
  dataLoading: boolean;
  isOnline: boolean;
  hasPendingWrites: boolean;
}

const emptyMasterData: MasterDataMap = {
  tollPlazas: [],
  suppliers: [],
  transporters: [],
  locations: [],
  materials: [],
  operators: [],
};

const DataContext = createContext<DataContextValue | null>(null);

export const DataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { firebaseUser, profile, isActive } = useAuth();
  const [entries, setEntries] = useState<VehicleEntry[]>([]);
  const [vehicles, setVehicles] = useState<VehicleSummary[]>([]);
  const [masterData, setMasterData] = useState<MasterDataMap>(emptyMasterData);
  const [settings, setSettings] = useState<AppSettings>({
    ...DEFAULT_APP_SETTINGS,
    updatedBy: 'system',
    updatedAt: null,
  });
  const [printConfig, setPrintConfig] = useState<PrintConfig>({
    ...DEFAULT_PRINT_CONFIG,
    updatedBy: 'system',
    updatedAt: null,
  });
  const [dataLoading, setDataLoading] = useState(true);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [hasPendingWrites, setHasPendingWrites] = useState(false);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    if (!firebaseUser || !firebaseUser.emailVerified || !profile || !isActive) {
      setEntries([]);
      setVehicles([]);
      setMasterData(emptyMasterData);
      setDataLoading(false);
      return;
    }

    setDataLoading(true);
    const unsubs: (() => void)[] = [];

    const entriesQ = query(collection(db, 'vehicleEntries'), where('status', '==', 'active'));
    unsubs.push(
      onSnapshot(
        entriesQ,
        { includeMetadataChanges: true },
        (snap) => {
          const rows = snap.docs
            .map((d) => d.data() as VehicleEntry)
            .sort((a, b) => b.entryTimestamp - a.entryTimestamp);
          setEntries(rows);
          setHasPendingWrites(snap.metadata.hasPendingWrites);
          setDataLoading(false);
        },
        (error) => {
          setDataLoading(false);
          handleFirestoreError(error, OperationType.LIST, 'vehicleEntries');
        }
      )
    );

    const vehiclesQ = query(
      collection(db, 'vehicles'),
      where('lastWeightUnit', 'in', ['KG', 'Ton'])
    );
    unsubs.push(
      onSnapshot(
        vehiclesQ,
        (snap) => {
          const rows = snap.docs
            .map((d) => d.data() as VehicleSummary)
            .sort((a, b) => b.latestEntryTimestamp - a.latestEntryTimestamp);
          setVehicles(rows);
        },
        (error) => {
          handleFirestoreError(error, OperationType.LIST, 'vehicles');
        }
      )
    );

    const categories: MasterCategory[] = [
      'tollPlazas',
      'suppliers',
      'transporters',
      'locations',
      'materials',
      'operators',
    ];

    categories.forEach((cat) => {
      const q = query(collection(db, cat), where('status', 'in', ['active', 'inactive']));
      unsubs.push(
        onSnapshot(
          q,
          (snap) => {
            const list = snap.docs
              .map((d) => d.data() as MasterItem)
              .sort((a, b) => a.name.localeCompare(b.name));
            setMasterData((prev) => ({ ...prev, [cat]: list }));
          },
          (error) => {
            handleFirestoreError(error, OperationType.LIST, cat);
          }
        )
      );
    });

    unsubs.push(
      onSnapshot(
        doc(db, 'settings', 'app'),
        (snap) => {
          if (snap.exists()) {
            setSettings(snap.data() as AppSettings);
          }
        },
        () => {
          // Use defaults if settings doc not initialized yet
        }
      )
    );

    unsubs.push(
      onSnapshot(
        doc(db, 'settings', 'print'),
        (snap) => {
          if (snap.exists()) {
            setPrintConfig({
              ...DEFAULT_PRINT_CONFIG,
              ...(snap.data() as Partial<PrintConfig>),
              updatedBy: (snap.data() as PrintConfig).updatedBy || 'system',
            });
          }
        },
        () => {
          // Use defaults if print settings doc not initialized yet
        }
      )
    );

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [firebaseUser, profile, isActive]);

  return (
    <DataContext.Provider
      value={{
        entries,
        vehicles,
        masterData,
        settings,
        printConfig,
        dataLoading,
        isOnline,
        hasPendingWrites,
      }}
    >
      {children}
    </DataContext.Provider>
  );
};

export function useData(): DataContextValue {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used inside DataProvider');
  return ctx;
}
