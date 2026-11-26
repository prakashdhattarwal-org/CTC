import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  CheckCircle2,
  FileText,
  History,
  Printer,
  RotateCcw,
  Save,
  Sparkles,
} from 'lucide-react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '@/src/firebase/firebaseConfig';
import { useAuth } from '@/src/context/AuthContext';
import { useData } from '@/src/context/DataContext';
import { DotMatrixPrint } from '@/src/components/DotMatrixPrint';
import { SearchableSelect } from '@/src/components/SearchableSelect';
import {
  checkRstAvailability,
  createVehicleEntry,
  getVehicleSuggestion,
  updateVehicleEntry,
} from '@/src/services/entryService';
import { createMasterItem } from '@/src/services/masterDataService';
import type { MasterCategory, VehicleEntry, VehicleSummary, WeightUnit } from '@/src/types';
import {
  calculateCharges,
  calculateWeights,
  formatDateDDMMYYYY,
  formatINR,
  formatWeight,
  getNowInKolkata,
  normalizeRstNumber,
} from '@/src/utils/formatters';

export const AddEntryPage: React.FC = () => {
  const { id: editId } = useParams<{ id?: string }>();
  const isEditMode = Boolean(editId);
  const navigate = useNavigate();

  const { profile, isAdmin, canEditEntries } = useAuth();
  const { entries, masterData, settings, printConfig } = useData();

  const defaultDateTime = useMemo(() => getNowInKolkata(), []);
  const defaultUnit = profile?.defaultWeightUnit || settings.defaultWeightUnit || 'Ton';

  // Form states
  const [tollPlazaId, setTollPlazaId] = useState('');
  const [tollPlazaName, setTollPlazaName] = useState('');
  const [rstNumber, setRstNumber] = useState('');
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [supplierId, setSupplierId] = useState('');
  const [supplierName, setSupplierName] = useState('');
  const [transporterId, setTransporterId] = useState('');
  const [transporterName, setTransporterName] = useState('');
  const [locationId, setLocationId] = useState('');
  const [locationName, setLocationName] = useState('');
  const [materialId, setMaterialId] = useState('');
  const [materialName, setMaterialName] = useState('');

  const [weightUnit, setWeightUnit] = useState<WeightUnit>(defaultUnit);
  const [grossWeightStr, setGrossWeightStr] = useState('');
  const [tareWeightStr, setTareWeightStr] = useState('');

  const [entryDate, setEntryDate] = useState(defaultDateTime.entryDate);
  const [entryTime, setEntryTime] = useState(defaultDateTime.entryTime);

  const [charge1Str, setCharge1Str] = useState('0');
  const [charge2Str, setCharge2Str] = useState('0');

  const [operatorId, setOperatorId] = useState(profile?.uid || '');
  const [operatorName, setOperatorName] = useState(profile?.fullName || '');

  // Track which fields the user manually modified so vehicle suggestions never overwrite them
  const touchedFieldsRef = useRef<Set<string>>(new Set());
  const [vehicleSuggestion, setVehicleSuggestion] = useState<VehicleSummary | null>(null);
  const [rstStatus, setRstStatus] = useState<'idle' | 'checking' | 'available' | 'taken'>('idle');

  const [existingEntry, setExistingEntry] = useState<VehicleEntry | null>(null);
  const [loadingEdit, setLoadingEdit] = useState(isEditMode);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [savedEntry, setSavedEntry] = useState<VehicleEntry | null>(null);
  const [dotMatrixOpen, setDotMatrixOpen] = useState(false);

  const canAddMaster = isAdmin || settings.allowOperatorMasterAdd;

  // Populate default operator on mount
  useEffect(() => {
    if (!isEditMode && profile) {
      setOperatorId(profile.uid);
      setOperatorName(profile.fullName);
    }
  }, [isEditMode, profile]);

  // Load existing entry when editing
  useEffect(() => {
    if (!isEditMode || !editId) return;
    if (!canEditEntries) {
      navigate('/records', { replace: true });
      return;
    }

    const fromCache = entries.find((e) => e.id === editId);
    const populate = (e: VehicleEntry) => {
      setExistingEntry(e);
      setTollPlazaId(e.tollPlazaId);
      setTollPlazaName(e.tollPlazaName);
      setRstNumber(e.rstNumber);
      setVehicleNumber(e.vehicleNumber);
      setSupplierId(e.supplierId);
      setSupplierName(e.supplierName);
      setTransporterId(e.transporterId);
      setTransporterName(e.transporterName);
      setLocationId(e.locationId);
      setLocationName(e.locationName);
      setMaterialId(e.materialId);
      setMaterialName(e.materialName);
      setWeightUnit(e.weightUnit);
      setGrossWeightStr(String(e.grossWeight));
      setTareWeightStr(String(e.tareWeight));
      setEntryDate(e.entryDate);
      setEntryTime(e.entryTime);
      setCharge1Str(String(e.charge1));
      setCharge2Str(String(e.charge2));
      setOperatorId(e.operatorId);
      setOperatorName(e.operatorName);
      setLoadingEdit(false);
    };

    if (fromCache) {
      populate(fromCache);
    } else {
      getDoc(doc(db, 'vehicleEntries', editId))
        .then((snap) => {
          if (snap.exists()) {
            populate(snap.data() as VehicleEntry);
          } else {
            setError('Vehicle entry not found.');
            setLoadingEdit(false);
          }
        })
        .catch(() => {
          setError('Unable to load vehicle entry for editing.');
          setLoadingEdit(false);
        });
    }
  }, [isEditMode, editId, canEditEntries, entries, navigate]);

  const grossNum = parseFloat(grossWeightStr) || 0;
  const tareNum = parseFloat(tareWeightStr) || 0;
  const tareExceedsGross = grossWeightStr !== '' && tareWeightStr !== '' && tareNum > grossNum;

  const weightCalc = useMemo(
    () => calculateWeights(grossNum, tareNum, weightUnit),
    [grossNum, tareNum, weightUnit]
  );

  const charge1Num = parseFloat(charge1Str) || 0;
  const charge2Num = parseFloat(charge2Str) || 0;
  const chargeCalc = useMemo(
    () => calculateCharges(charge1Num, charge2Num),
    [charge1Num, charge2Num]
  );

  // Check RST uniqueness on blur
  const handleRstBlur = async () => {
    const norm = normalizeRstNumber(rstNumber);
    setRstNumber(norm);
    if (!norm) {
      setRstStatus('idle');
      return;
    }
    if (isEditMode && existingEntry && norm === existingEntry.normalizedRstNumber) {
      setRstStatus('available');
      return;
    }
    setRstStatus('checking');
    try {
      const available = await checkRstAvailability(norm);
      setRstStatus(available ? 'available' : 'taken');
    } catch {
      setRstStatus('idle');
    }
  };

  // Suggest previously used vehicle information without overwriting manual fields
  const handleVehicleBlur = async () => {
    const cleaned = vehicleNumber.trim().toUpperCase().replace(/\s+/g, '');
    setVehicleNumber(cleaned);
    if (cleaned.length < 3 || isEditMode) {
      setVehicleSuggestion(null);
      return;
    }
    try {
      const prev = await getVehicleSuggestion(cleaned);
      setVehicleSuggestion(prev);
    } catch {
      setVehicleSuggestion(null);
    }
  };

  const applyVehicleSuggestions = () => {
    if (!vehicleSuggestion) return;
    if (!touchedFieldsRef.current.has('tollPlaza') && !tollPlazaId && vehicleSuggestion.lastTollPlazaId) {
      setTollPlazaId(vehicleSuggestion.lastTollPlazaId);
      setTollPlazaName(vehicleSuggestion.lastTollPlazaName);
    }
    if (!touchedFieldsRef.current.has('supplier') && !supplierId && vehicleSuggestion.lastSupplierId) {
      setSupplierId(vehicleSuggestion.lastSupplierId);
      setSupplierName(vehicleSuggestion.lastSupplierName);
    }
    if (!touchedFieldsRef.current.has('transporter') && !transporterId && vehicleSuggestion.lastTransporterId) {
      setTransporterId(vehicleSuggestion.lastTransporterId);
      setTransporterName(vehicleSuggestion.lastTransporterName);
    }
    if (!touchedFieldsRef.current.has('location') && !locationId && vehicleSuggestion.lastLocationId) {
      setLocationId(vehicleSuggestion.lastLocationId);
      setLocationName(vehicleSuggestion.lastLocationName);
    }
    if (!touchedFieldsRef.current.has('material') && !materialId && vehicleSuggestion.lastMaterialId) {
      setMaterialId(vehicleSuggestion.lastMaterialId);
      setMaterialName(vehicleSuggestion.lastMaterialName);
    }
    if (!touchedFieldsRef.current.has('weightUnit')) {
      setWeightUnit(vehicleSuggestion.lastWeightUnit);
    }
  };

  const handleQuickAddMaster = async (category: MasterCategory, name: string) => {
    if (!profile) throw new Error('Not authenticated');
    return createMasterItem(category, {
      name,
      actorUid: profile.uid,
      actorName: profile.fullName,
    });
  };

  const resetForm = () => {
    const now = getNowInKolkata();
    setTollPlazaId('');
    setTollPlazaName('');
    setRstNumber('');
    setVehicleNumber('');
    setSupplierId('');
    setSupplierName('');
    setTransporterId('');
    setTransporterName('');
    setLocationId('');
    setLocationName('');
    setMaterialId('');
    setMaterialName('');
    setWeightUnit(defaultUnit);
    setGrossWeightStr('');
    setTareWeightStr('');
    setEntryDate(now.entryDate);
    setEntryTime(now.entryTime);
    setCharge1Str('0');
    setCharge2Str('0');
    setOperatorId(profile?.uid || '');
    setOperatorName(profile?.fullName || '');
    setVehicleSuggestion(null);
    setRstStatus('idle');
    setError('');
    touchedFieldsRef.current.clear();
  };

  const validateForm = (): string | null => {
    if (!tollPlazaId || !tollPlazaName) return 'Please select a Toll Plaza Name.';
    if (!normalizeRstNumber(rstNumber)) return 'Please enter a valid alphanumeric RST Number.';
    if (vehicleNumber.trim().replace(/\s+/g, '').length < 3) {
      return 'Please enter a valid Vehicle Number.';
    }
    if (!supplierId || !supplierName) return 'Please select a Supplier.';
    if (!transporterId || !transporterName) return 'Please select a Transporter.';
    if (!locationId || !locationName) return 'Please select a Location.';
    if (!materialId || !materialName) return 'Please select a Material.';
    if (grossWeightStr === '' || grossNum <= 0) return 'Gross Weight must be greater than 0.';
    if (tareWeightStr === '' || tareNum < 0) return 'Tare Weight cannot be negative.';
    if (tareNum > grossNum) return 'Tare Weight cannot exceed Gross Weight.';
    if (charge1Num < 0 || charge2Num < 0) return 'Transport charges cannot be negative.';
    if (!entryDate) return 'Entry Date is required.';
    if (!entryTime) return 'Entry Time is required.';
    if (!operatorId || !operatorName) return 'Operator Name is required.';
    return null;
  };

  const handleSubmit = async (addAnother: boolean) => {
    if (submitting || !profile) return;
    setError('');

    const validationMsg = validateForm();
    if (validationMsg) {
      setError(validationMsg);
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        tollPlazaId,
        tollPlazaName,
        rstNumber,
        vehicleNumber,
        supplierId,
        supplierName,
        transporterId,
        transporterName,
        locationId,
        locationName,
        materialId,
        materialName,
        grossWeight: grossNum,
        tareWeight: tareNum,
        weightUnit,
        entryDate,
        entryTime,
        charge1: charge1Num,
        charge2: charge2Num,
        operatorId: isAdmin ? operatorId : profile.uid,
        operatorName: isAdmin ? operatorName : profile.fullName,
      };

      if (isEditMode && existingEntry) {
        await updateVehicleEntry(
          existingEntry,
          payload,
          { uid: profile.uid, name: profile.fullName },
          isAdmin
        );
        navigate('/records');
        return;
      }

      const created = await createVehicleEntry(payload, {
        uid: profile.uid,
        name: profile.fullName,
      });

      setSavedEntry(created);
      if (addAnother) {
        resetForm();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save vehicle entry.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingEdit) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
        Loading entry record...
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Success Banner after Save */}
      {savedEntry && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-5 space-y-3">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-semibold text-emerald-950">
                Vehicle Entry Saved Successfully
              </h3>
              <p className="text-xs text-emerald-800 mt-0.5">
                Entry ID: <span className="font-mono-tabular font-bold">{savedEntry.id}</span> ·
                Vehicle: <span className="font-mono-tabular font-semibold">{savedEntry.vehicleNumber}</span> ·
                RST: <span className="font-mono-tabular font-semibold">{savedEntry.rstNumber}</span>
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2.5 pl-8">
            <button
              type="button"
              onClick={() => setDotMatrixOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800"
            >
              <Printer className="w-3.5 h-3.5" />
              Print Dot Matrix
            </button>
            <Link
              to={`/receipt/${savedEntry.id}`}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-900 text-white text-xs font-medium rounded-lg hover:bg-blue-800"
            >
              <FileText className="w-3.5 h-3.5" />
              Print A4
            </Link>
            <Link
              to={`/?search=${encodeURIComponent(savedEntry.normalizedVehicleNumber)}`}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-emerald-300 text-emerald-900 text-xs font-medium rounded-lg hover:bg-emerald-100/60"
            >
              <History className="w-3.5 h-3.5" />
              View Vehicle History
            </Link>
            <Link
              to="/records"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-300 text-slate-700 text-xs font-medium rounded-lg hover:bg-slate-50"
            >
              View All Records
            </Link>
          </div>
        </div>
      )}

      <DotMatrixPrint
        open={dotMatrixOpen}
        entry={savedEntry}
        printConfig={printConfig}
        onClose={() => setDotMatrixOpen(false)}
      />

      {error && (
        <div className="p-4 text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl">
          {error}
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleSubmit(false);
        }}
        className="space-y-6"
      >
        {/* SECTION A: TRANSPORT INFORMATION */}
        <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Section A. Transport Information
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Select master parties and enter unique RST and vehicle registration numbers.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                RST Number <span className="text-red-600">*</span>
              </label>
              <input
                type="text"
                required
                value={rstNumber}
                onChange={(e) => {
                  setRstNumber(e.target.value.toUpperCase());
                  setRstStatus('idle');
                }}
                onBlur={() => void handleRstBlur()}
                placeholder="e.g. RST001"
                className={`w-full px-3 py-2.5 text-sm font-mono-tabular border rounded-lg focus:outline-none focus:ring-2 ${
                  rstStatus === 'taken'
                    ? 'border-red-400 focus:ring-red-200'
                    : 'border-slate-300 focus:border-blue-800 focus:ring-blue-800/15'
                }`}
              />
              {rstStatus === 'checking' && (
                <p className="mt-1 text-xs text-slate-500">Checking global RST uniqueness...</p>
              )}
              {rstStatus === 'available' && (
                <p className="mt-1 text-xs text-emerald-700">RST Number is available.</p>
              )}
              {rstStatus === 'taken' && (
                <p className="mt-1 text-xs text-red-600">
                  Duplicate RST: this RST number is already registered.
                </p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Vehicle Number <span className="text-red-600">*</span>
              </label>
              <input
                type="text"
                required
                value={vehicleNumber}
                onChange={(e) => setVehicleNumber(e.target.value.toUpperCase())}
                onBlur={() => void handleVehicleBlur()}
                placeholder="e.g. MH12AB1234"
                className="w-full px-3 py-2.5 text-sm font-mono-tabular border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800 focus:ring-2 focus:ring-blue-800/15"
              />
              <p className="mt-1 text-xs text-slate-400">
                Spaces removed automatically for consistent history search.
              </p>
            </div>
          </div>

          {vehicleSuggestion && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <Sparkles className="w-4 h-4 text-blue-800 shrink-0 mt-0.5" />
                <div className="text-xs text-blue-950">
                  <div className="font-semibold">
                    Previous history found for {vehicleSuggestion.vehicleNumber} ({vehicleSuggestion.totalEntries} entries)
                  </div>
                  <div className="text-blue-800 mt-0.5">
                    Last used: {vehicleSuggestion.lastSupplierName} · {vehicleSuggestion.lastTransporterName} · {vehicleSuggestion.lastMaterialName}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={applyVehicleSuggestions}
                className="px-3 py-1.5 bg-blue-900 text-white text-xs font-medium rounded-md hover:bg-blue-800 whitespace-nowrap self-start sm:self-auto"
              >
                Fill Empty Fields
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <SearchableSelect
              label="Toll Plaza Name"
              required
              items={masterData.tollPlazas}
              valueId={tollPlazaId}
              allowAdd={canAddMaster}
              onAddNew={(name) => handleQuickAddMaster('tollPlazas', name)}
              onChange={(item) => {
                touchedFieldsRef.current.add('tollPlaza');
                setTollPlazaId(item?.id || '');
                setTollPlazaName(item?.name || '');
              }}
              placeholder="Select toll plaza..."
            />

            <SearchableSelect
              label="Supplier"
              required
              items={masterData.suppliers}
              valueId={supplierId}
              allowAdd={canAddMaster}
              onAddNew={(name) => handleQuickAddMaster('suppliers', name)}
              onChange={(item) => {
                touchedFieldsRef.current.add('supplier');
                setSupplierId(item?.id || '');
                setSupplierName(item?.name || '');
              }}
              placeholder="Select supplier..."
            />

            <SearchableSelect
              label="Transporter"
              required
              items={masterData.transporters}
              valueId={transporterId}
              allowAdd={canAddMaster}
              onAddNew={(name) => handleQuickAddMaster('transporters', name)}
              onChange={(item) => {
                touchedFieldsRef.current.add('transporter');
                setTransporterId(item?.id || '');
                setTransporterName(item?.name || '');
              }}
              placeholder="Select transporter..."
            />

            <SearchableSelect
              label="Location"
              required
              items={masterData.locations}
              valueId={locationId}
              allowAdd={canAddMaster}
              onAddNew={(name) => handleQuickAddMaster('locations', name)}
              onChange={(item) => {
                touchedFieldsRef.current.add('location');
                setLocationId(item?.id || '');
                setLocationName(item?.name || '');
              }}
              placeholder="Select location..."
            />

            <SearchableSelect
              label="Material"
              required
              items={masterData.materials}
              valueId={materialId}
              allowAdd={canAddMaster}
              onAddNew={(name) => handleQuickAddMaster('materials', name)}
              onChange={(item) => {
                touchedFieldsRef.current.add('material');
                setMaterialId(item?.id || '');
                setMaterialName(item?.name || '');
              }}
              placeholder="Select material..."
            />
          </div>
        </section>

        {/* SECTION B: WEIGHT INFORMATION */}
        <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Section B. Weight Information
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Net Weight = Gross Weight - Tare Weight (1 Ton = 1000 KG).
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
              {(['Ton', 'KG'] as WeightUnit[]).map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => {
                    touchedFieldsRef.current.add('weightUnit');
                    setWeightUnit(u);
                  }}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                    weightUnit === u
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {u}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Gross Weight ({weightUnit}) <span className="text-red-600">*</span>
              </label>
              <input
                type="number"
                step="any"
                min="0"
                required
                value={grossWeightStr}
                onChange={(e) => setGrossWeightStr(e.target.value)}
                placeholder={weightUnit === 'Ton' ? 'e.g. 35' : 'e.g. 35000'}
                className="w-full px-3 py-2.5 text-sm font-mono-tabular border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Tare Weight ({weightUnit}) <span className="text-red-600">*</span>
              </label>
              <input
                type="number"
                step="any"
                min="0"
                required
                value={tareWeightStr}
                onChange={(e) => setTareWeightStr(e.target.value)}
                placeholder={weightUnit === 'Ton' ? 'e.g. 15' : 'e.g. 15000'}
                className={`w-full px-3 py-2.5 text-sm font-mono-tabular border rounded-lg focus:outline-none ${
                  tareExceedsGross ? 'border-red-400' : 'border-slate-300 focus:border-blue-800'
                }`}
              />
              {tareExceedsGross && (
                <p className="mt-1 text-xs text-red-600">Tare Weight cannot exceed Gross Weight.</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Net Weight ({weightUnit})
              </label>
              <div className="px-3 py-2.5 text-sm font-mono-tabular font-bold text-blue-900 bg-slate-50 border border-slate-200 rounded-lg">
                {formatWeight(weightCalc.netWeight, weightUnit)}
              </div>
              <p className="mt-1 text-xs text-slate-500 font-mono-tabular">
                Internal KG: {weightCalc.netWeightKg.toLocaleString('en-IN')} KG
              </p>
            </div>
          </div>
        </section>

        {/* SECTION C & D: DATE/TIME AND TRANSPORT CHARGES */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
            <div className="border-b border-slate-100 pb-3">
              <h2 className="font-display text-base font-semibold text-slate-900">
                Section C. Date & Time (IST)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Asia/Kolkata business time · Display: {formatDateDDMMYYYY(entryDate)}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">
                  Entry Date <span className="text-red-600">*</span>
                </label>
                <input
                  type="date"
                  required
                  value={entryDate}
                  onChange={(e) => setEntryDate(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm font-mono-tabular border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">
                  Entry Time <span className="text-red-600">*</span>
                </label>
                <input
                  type="time"
                  required
                  value={entryTime}
                  onChange={(e) => setEntryTime(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm font-mono-tabular border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                />
              </div>
            </div>
          </section>

          <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
            <div className="border-b border-slate-100 pb-3">
              <h2 className="font-display text-base font-semibold text-slate-900">
                Section D. Transport Charges (INR)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Total Charge = Charge 1 + Charge 2
              </p>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Charge 1 (₹)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={charge1Str}
                  onChange={(e) => setCharge1Str(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm font-mono-tabular border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Charge 2 (₹)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={charge2Str}
                  onChange={(e) => setCharge2Str(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm font-mono-tabular border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Total Charge
                </label>
                <div className="px-3 py-2.5 text-sm font-mono-tabular font-bold text-slate-900 bg-slate-50 border border-slate-200 rounded-lg truncate">
                  {formatINR(chargeCalc.totalCharge)}
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* SECTION E: OPERATOR INFORMATION */}
        <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Section E. Operator Information
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {isAdmin
                ? 'Administrators may record entries on behalf of any active operator.'
                : 'Automatically locked to your authenticated operator account.'}
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {isAdmin ? (
              <SearchableSelect
                label="Operator Name"
                required
                items={masterData.operators}
                valueId={operatorId}
                onChange={(item) => {
                  setOperatorId(item?.id || '');
                  setOperatorName(item?.name || '');
                }}
                placeholder="Select operator..."
              />
            ) : (
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">
                  Operator Name
                </label>
                <input
                  type="text"
                  readOnly
                  value={operatorName}
                  className="w-full px-3 py-2.5 text-sm bg-slate-100 text-slate-700 border border-slate-200 rounded-lg cursor-not-allowed"
                />
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Authenticated Recorder
              </label>
              <input
                type="text"
                readOnly
                value={profile?.fullName || ''}
                className="w-full px-3 py-2.5 text-sm bg-slate-100 text-slate-600 border border-slate-200 rounded-lg cursor-not-allowed"
              />
            </div>
          </div>
        </section>

        {/* SECTION F: FORM BUTTONS */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <div className="flex flex-wrap gap-2.5">
            <button
              type="submit"
              disabled={submitting || tareExceedsGross || rstStatus === 'taken'}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-900 hover:bg-blue-800 text-white text-sm font-semibold rounded-lg transition-colors disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              {submitting
                ? 'Saving Entry...'
                : isEditMode
                  ? 'Update Entry'
                  : 'Save Entry'}
            </button>

            {!isEditMode && (
              <button
                type="button"
                disabled={submitting || tareExceedsGross || rstStatus === 'taken'}
                onClick={() => void handleSubmit(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium rounded-lg transition-colors disabled:opacity-50"
              >
                Save & Add Another
              </button>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            {!isEditMode && (
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-white border border-slate-300 text-slate-700 text-sm font-medium rounded-lg hover:bg-slate-50"
              >
                <RotateCcw className="w-4 h-4" />
                Reset Form
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate(isEditMode ? '/records' : '/')}
              className="px-4 py-2.5 bg-white border border-slate-300 text-slate-700 text-sm font-medium rounded-lg hover:bg-slate-50"
            >
              Cancel
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
