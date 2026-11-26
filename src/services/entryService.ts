import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  where,
} from 'firebase/firestore';
import { db } from '@/src/firebase/firebaseConfig';
import { handleFirestoreError, OperationType } from '@/src/firebase/errorHandler';
import type {
  MasterCategory,
  RstRegistryEntry,
  VehicleEntry,
  VehicleEntryInput,
  VehicleSummary,
} from '@/src/types';
import {
  calculateCharges,
  calculateWeights,
  formatVehicleNumberDisplay,
  generateSafeId,
  normalizeRstNumber,
  normalizeVehicleNumber,
  toKolkataTimestamp,
} from '@/src/utils/formatters';

interface ActorInfo {
  uid: string;
  name: string;
}

export async function getVehicleSuggestion(
  vehicleNumberRaw: string
): Promise<VehicleSummary | null> {
  const norm = normalizeVehicleNumber(vehicleNumberRaw);
  if (norm.length < 3) return null;
  try {
    const snap = await getDoc(doc(db, 'vehicles', norm));
    return snap.exists() ? (snap.data() as VehicleSummary) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `vehicles/${norm}`);
  }
}

export async function checkRstAvailability(rstRaw: string): Promise<boolean> {
  const norm = normalizeRstNumber(rstRaw);
  if (!norm) return false;
  try {
    const snap = await getDoc(doc(db, 'rstRegistry', norm));
    return !snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `rstRegistry/${norm}`);
  }
}

export async function createVehicleEntry(
  input: VehicleEntryInput,
  actor: ActorInfo
): Promise<VehicleEntry> {
  const rstDisplay = input.rstNumber.trim().toUpperCase().replace(/\s+/g, '');
  const normalizedRstNumber = normalizeRstNumber(input.rstNumber);
  const vehicleDisplay = formatVehicleNumberDisplay(input.vehicleNumber);
  const normalizedVehicleNumber = normalizeVehicleNumber(input.vehicleNumber);

  if (!normalizedRstNumber) {
    throw new Error('A valid alphanumeric RST Number is required.');
  }
  if (normalizedVehicleNumber.length < 3) {
    throw new Error('A valid Vehicle Number (minimum 3 characters) is required.');
  }
  if (input.grossWeight < 0 || input.tareWeight < 0) {
    throw new Error('Weights cannot be negative.');
  }
  if (input.tareWeight > input.grossWeight) {
    throw new Error('Tare Weight cannot exceed Gross Weight.');
  }
  if (input.charge1 < 0 || input.charge2 < 0) {
    throw new Error('Transport charges cannot be negative.');
  }

  const weights = calculateWeights(input.grossWeight, input.tareWeight, input.weightUnit);
  const charges = calculateCharges(input.charge1, input.charge2);
  const entryTimestamp = toKolkataTimestamp(input.entryDate, input.entryTime);
  const entryId = generateSafeId('ent');
  const logId = generateSafeId('log');

  const rstRef = doc(db, 'rstRegistry', normalizedRstNumber);
  const entryRef = doc(db, 'vehicleEntries', entryId);
  const vehicleRef = doc(db, 'vehicles', normalizedVehicleNumber);
  const logRef = doc(db, 'activityLogs', logId);

  const masterRefs: { category: MasterCategory; id: string }[] = [
    { category: 'tollPlazas', id: input.tollPlazaId },
    { category: 'suppliers', id: input.supplierId },
    { category: 'transporters', id: input.transporterId },
    { category: 'locations', id: input.locationId },
    { category: 'materials', id: input.materialId },
    { category: 'operators', id: input.operatorId },
  ];

  const uniqueMasterRefs = masterRefs.filter((m) => Boolean(m.id));

  try {
    const createdEntry = await runTransaction(db, async (tx) => {
      // Phase 1: ALL reads before writes
      const [rstSnap, vehicleSnap, ...masterSnaps] = await Promise.all([
        tx.get(rstRef),
        tx.get(vehicleRef),
        ...uniqueMasterRefs.map((m) => tx.get(doc(db, m.category, m.id))),
      ]);

      if (rstSnap.exists()) {
        const existingRst = rstSnap.data() as RstRegistryEntry;
        throw new Error(
          `Duplicate RST Number: "${normalizedRstNumber}" is already registered to vehicle ${existingRst.vehicleNumber}.`
        );
      }

      // Phase 2: Atomic writes
      const entryPayload = {
        id: entryId,
        tollPlazaId: input.tollPlazaId,
        tollPlazaName: input.tollPlazaName.trim().slice(0, 150),
        rstNumber: rstDisplay.slice(0, 60),
        normalizedRstNumber: normalizedRstNumber.slice(0, 60),
        vehicleNumber: vehicleDisplay.slice(0, 40),
        normalizedVehicleNumber: normalizedVehicleNumber.slice(0, 40),
        supplierId: input.supplierId,
        supplierName: input.supplierName.trim().slice(0, 150),
        transporterId: input.transporterId,
        transporterName: input.transporterName.trim().slice(0, 150),
        locationId: input.locationId,
        locationName: input.locationName.trim().slice(0, 150),
        materialId: input.materialId,
        materialName: input.materialName.trim().slice(0, 150),
        grossWeight: weights.grossWeight,
        tareWeight: weights.tareWeight,
        netWeight: weights.netWeight,
        weightUnit: input.weightUnit,
        grossWeightKg: weights.grossWeightKg,
        tareWeightKg: weights.tareWeightKg,
        netWeightKg: weights.netWeightKg,
        entryDate: input.entryDate,
        entryTime: input.entryTime,
        entryTimestamp,
        charge1: charges.charge1,
        charge2: charges.charge2,
        totalCharge: charges.totalCharge,
        operatorId: input.operatorId,
        operatorName: input.operatorName.trim().slice(0, 120),
        createdBy: actor.uid,
        createdByName: actor.name.trim().slice(0, 120),
        createdAt: serverTimestamp(),
        updatedBy: actor.uid,
        updatedByName: actor.name.trim().slice(0, 120),
        updatedAt: serverTimestamp(),
        status: 'active' as const,
      };

      tx.set(rstRef, {
        normalizedRstNumber: normalizedRstNumber.slice(0, 60),
        rstNumber: rstDisplay.slice(0, 60),
        entryId,
        vehicleNumber: vehicleDisplay.slice(0, 40),
        status: 'active',
        createdBy: actor.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      tx.set(entryRef, entryPayload);

      const prevVehicle = vehicleSnap.exists() ? (vehicleSnap.data() as VehicleSummary) : null;
      const firstEntryDate =
        prevVehicle && prevVehicle.firstEntryDate
          ? prevVehicle.firstEntryDate < input.entryDate
            ? prevVehicle.firstEntryDate
            : input.entryDate
          : input.entryDate;
      const latestEntryDate =
        prevVehicle && prevVehicle.latestEntryDate
          ? prevVehicle.latestEntryDate > input.entryDate
            ? prevVehicle.latestEntryDate
            : input.entryDate
          : input.entryDate;

      tx.set(vehicleRef, {
        vehicleNumber: vehicleDisplay.slice(0, 40),
        normalizedVehicleNumber: normalizedVehicleNumber.slice(0, 40),
        totalEntries: (prevVehicle?.totalEntries ?? 0) + 1,
        firstEntryDate,
        latestEntryDate,
        latestEntryTimestamp: Math.max(prevVehicle?.latestEntryTimestamp ?? 0, entryTimestamp),
        totalGrossWeightKg: Math.round(((prevVehicle?.totalGrossWeightKg ?? 0) + weights.grossWeightKg) * 1000) / 1000,
        totalTareWeightKg: Math.round(((prevVehicle?.totalTareWeightKg ?? 0) + weights.tareWeightKg) * 1000) / 1000,
        totalNetWeightKg: Math.round(((prevVehicle?.totalNetWeightKg ?? 0) + weights.netWeightKg) * 1000) / 1000,
        totalCharges: Math.round(((prevVehicle?.totalCharges ?? 0) + charges.totalCharge) * 100) / 100,
        lastTollPlazaId: input.tollPlazaId,
        lastTollPlazaName: input.tollPlazaName.trim().slice(0, 150),
        lastSupplierId: input.supplierId,
        lastSupplierName: input.supplierName.trim().slice(0, 150),
        lastTransporterId: input.transporterId,
        lastTransporterName: input.transporterName.trim().slice(0, 150),
        lastLocationId: input.locationId,
        lastLocationName: input.locationName.trim().slice(0, 150),
        lastMaterialId: input.materialId,
        lastMaterialName: input.materialName.trim().slice(0, 150),
        lastWeightUnit: input.weightUnit,
        updatedAt: serverTimestamp(),
      });

      masterSnaps.forEach((snap, idx) => {
        if (snap.exists()) {
          const meta = uniqueMasterRefs[idx];
          const currentUsage = Number(snap.data()?.usageCount ?? 0);
          tx.update(doc(db, meta.category, meta.id), {
            usageCount: currentUsage + 1,
            updatedAt: serverTimestamp(),
          });
        }
      });

      tx.set(logRef, {
        id: logId,
        userId: actor.uid,
        userName: actor.name.slice(0, 120),
        action: 'VEHICLE_ENTRY_CREATED',
        entityType: 'vehicleEntries',
        recordId: entryId,
        details: `Created entry ${entryId} for vehicle ${vehicleDisplay} (RST: ${rstDisplay}, Net: ${weights.netWeight} ${input.weightUnit}, Charge: INR ${charges.totalCharge})`,
        changedFields: ['rstNumber', 'vehicleNumber', 'netWeight', 'totalCharge'],
        timestamp: serverTimestamp(),
      });

      return { ...entryPayload, createdAt: null, updatedAt: null } as VehicleEntry;
    });

    return createdEntry;
  } catch (error) {
    if (error instanceof Error && error.message.includes('Duplicate RST Number')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.CREATE, `vehicleEntries/${entryId}`);
  }
}

export async function updateVehicleEntry(
  existingEntry: VehicleEntry,
  input: VehicleEntryInput,
  actor: ActorInfo,
  allowOperatorChange: boolean
): Promise<void> {
  const rstDisplay = input.rstNumber.trim().toUpperCase().replace(/\s+/g, '');
  const newNormalizedRst = normalizeRstNumber(input.rstNumber);
  const oldNormalizedRst = existingEntry.normalizedRstNumber;
  const vehicleDisplay = formatVehicleNumberDisplay(input.vehicleNumber);
  const newNormalizedVehicle = normalizeVehicleNumber(input.vehicleNumber);
  const oldNormalizedVehicle = existingEntry.normalizedVehicleNumber;

  if (!newNormalizedRst) throw new Error('A valid RST Number is required.');
  if (newNormalizedVehicle.length < 3) throw new Error('A valid Vehicle Number is required.');
  if (input.tareWeight > input.grossWeight) {
    throw new Error('Tare Weight cannot exceed Gross Weight.');
  }

  const weights = calculateWeights(input.grossWeight, input.tareWeight, input.weightUnit);
  const charges = calculateCharges(input.charge1, input.charge2);
  const entryTimestamp = toKolkataTimestamp(input.entryDate, input.entryTime);
  const rstChanged = newNormalizedRst !== oldNormalizedRst;
  const vehicleChanged = newNormalizedVehicle !== oldNormalizedVehicle;
  const logId = generateSafeId('log');

  const changedFields: string[] = [];
  if (rstChanged) changedFields.push('rstNumber');
  if (vehicleChanged) changedFields.push('vehicleNumber');
  if (existingEntry.grossWeight !== weights.grossWeight || existingEntry.tareWeight !== weights.tareWeight) {
    changedFields.push('weights');
  }
  if (existingEntry.totalCharge !== charges.totalCharge) changedFields.push('charges');
  if (existingEntry.supplierId !== input.supplierId) changedFields.push('supplier');
  if (existingEntry.transporterId !== input.transporterId) changedFields.push('transporter');
  if (existingEntry.locationId !== input.locationId) changedFields.push('location');
  if (existingEntry.materialId !== input.materialId) changedFields.push('material');
  if (existingEntry.tollPlazaId !== input.tollPlazaId) changedFields.push('tollPlaza');

  try {
    await runTransaction(db, async (tx) => {
      const entryRef = doc(db, 'vehicleEntries', existingEntry.id);
      const oldRstRef = doc(db, 'rstRegistry', oldNormalizedRst);
      const newRstRef = doc(db, 'rstRegistry', newNormalizedRst);
      const oldVehRef = doc(db, 'vehicles', oldNormalizedVehicle);
      const newVehRef = doc(db, 'vehicles', newNormalizedVehicle);

      const newRstSnap = rstChanged ? await tx.get(newRstRef) : null;
      const oldVehSnap = await tx.get(oldVehRef);
      const newVehSnap = vehicleChanged ? await tx.get(newVehRef) : null;

      if (rstChanged && newRstSnap?.exists()) {
        const dup = newRstSnap.data() as RstRegistryEntry;
        throw new Error(
          `Duplicate RST Number: "${newNormalizedRst}" is already assigned to vehicle ${dup.vehicleNumber}.`
        );
      }

      const updatePayload: Record<string, unknown> = {
        tollPlazaId: input.tollPlazaId,
        tollPlazaName: input.tollPlazaName.trim().slice(0, 150),
        rstNumber: rstDisplay.slice(0, 60),
        normalizedRstNumber: newNormalizedRst.slice(0, 60),
        vehicleNumber: vehicleDisplay.slice(0, 40),
        normalizedVehicleNumber: newNormalizedVehicle.slice(0, 40),
        supplierId: input.supplierId,
        supplierName: input.supplierName.trim().slice(0, 150),
        transporterId: input.transporterId,
        transporterName: input.transporterName.trim().slice(0, 150),
        locationId: input.locationId,
        locationName: input.locationName.trim().slice(0, 150),
        materialId: input.materialId,
        materialName: input.materialName.trim().slice(0, 150),
        grossWeight: weights.grossWeight,
        tareWeight: weights.tareWeight,
        netWeight: weights.netWeight,
        weightUnit: input.weightUnit,
        grossWeightKg: weights.grossWeightKg,
        tareWeightKg: weights.tareWeightKg,
        netWeightKg: weights.netWeightKg,
        entryDate: input.entryDate,
        entryTime: input.entryTime,
        entryTimestamp,
        charge1: charges.charge1,
        charge2: charges.charge2,
        totalCharge: charges.totalCharge,
        updatedBy: actor.uid,
        updatedByName: actor.name.trim().slice(0, 120),
        updatedAt: serverTimestamp(),
      };

      if (allowOperatorChange) {
        updatePayload.operatorId = input.operatorId;
        updatePayload.operatorName = input.operatorName.trim().slice(0, 120);
      }

      tx.update(entryRef, updatePayload);

      if (rstChanged) {
        tx.delete(oldRstRef);
        tx.set(newRstRef, {
          normalizedRstNumber: newNormalizedRst.slice(0, 60),
          rstNumber: rstDisplay.slice(0, 60),
          entryId: existingEntry.id,
          vehicleNumber: vehicleDisplay.slice(0, 40),
          status: existingEntry.status,
          createdBy: existingEntry.createdBy,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.update(oldRstRef, {
          rstNumber: rstDisplay.slice(0, 60),
          vehicleNumber: vehicleDisplay.slice(0, 40),
          updatedAt: serverTimestamp(),
        });
      }

      if (existingEntry.status === 'active') {
        if (!vehicleChanged && oldVehSnap.exists()) {
          const prev = oldVehSnap.data() as VehicleSummary;
          tx.update(oldVehRef, {
            vehicleNumber: vehicleDisplay.slice(0, 40),
            totalGrossWeightKg: Math.max(
              0,
              Math.round((prev.totalGrossWeightKg - existingEntry.grossWeightKg + weights.grossWeightKg) * 1000) / 1000
            ),
            totalTareWeightKg: Math.max(
              0,
              Math.round((prev.totalTareWeightKg - existingEntry.tareWeightKg + weights.tareWeightKg) * 1000) / 1000
            ),
            totalNetWeightKg: Math.max(
              0,
              Math.round((prev.totalNetWeightKg - existingEntry.netWeightKg + weights.netWeightKg) * 1000) / 1000
            ),
            totalCharges: Math.max(
              0,
              Math.round((prev.totalCharges - existingEntry.totalCharge + charges.totalCharge) * 100) / 100
            ),
            lastTollPlazaId: input.tollPlazaId,
            lastTollPlazaName: input.tollPlazaName.trim().slice(0, 150),
            lastSupplierId: input.supplierId,
            lastSupplierName: input.supplierName.trim().slice(0, 150),
            lastTransporterId: input.transporterId,
            lastTransporterName: input.transporterName.trim().slice(0, 150),
            lastLocationId: input.locationId,
            lastLocationName: input.locationName.trim().slice(0, 150),
            lastMaterialId: input.materialId,
            lastMaterialName: input.materialName.trim().slice(0, 150),
            lastWeightUnit: input.weightUnit,
            updatedAt: serverTimestamp(),
          });
        } else if (vehicleChanged) {
          if (oldVehSnap.exists()) {
            const prevOld = oldVehSnap.data() as VehicleSummary;
            tx.update(oldVehRef, {
              totalEntries: Math.max(0, prevOld.totalEntries - 1),
              totalGrossWeightKg: Math.max(0, prevOld.totalGrossWeightKg - existingEntry.grossWeightKg),
              totalTareWeightKg: Math.max(0, prevOld.totalTareWeightKg - existingEntry.tareWeightKg),
              totalNetWeightKg: Math.max(0, prevOld.totalNetWeightKg - existingEntry.netWeightKg),
              totalCharges: Math.max(0, prevOld.totalCharges - existingEntry.totalCharge),
              updatedAt: serverTimestamp(),
            });
          }
          const prevNew = newVehSnap?.exists() ? (newVehSnap.data() as VehicleSummary) : null;
          tx.set(newVehRef, {
            vehicleNumber: vehicleDisplay.slice(0, 40),
            normalizedVehicleNumber: newNormalizedVehicle.slice(0, 40),
            totalEntries: (prevNew?.totalEntries ?? 0) + 1,
            firstEntryDate: prevNew?.firstEntryDate
              ? prevNew.firstEntryDate < input.entryDate
                ? prevNew.firstEntryDate
                : input.entryDate
              : input.entryDate,
            latestEntryDate: prevNew?.latestEntryDate
              ? prevNew.latestEntryDate > input.entryDate
                ? prevNew.latestEntryDate
                : input.entryDate
              : input.entryDate,
            latestEntryTimestamp: Math.max(prevNew?.latestEntryTimestamp ?? 0, entryTimestamp),
            totalGrossWeightKg: (prevNew?.totalGrossWeightKg ?? 0) + weights.grossWeightKg,
            totalTareWeightKg: (prevNew?.totalTareWeightKg ?? 0) + weights.tareWeightKg,
            totalNetWeightKg: (prevNew?.totalNetWeightKg ?? 0) + weights.netWeightKg,
            totalCharges: (prevNew?.totalCharges ?? 0) + charges.totalCharge,
            lastTollPlazaId: input.tollPlazaId,
            lastTollPlazaName: input.tollPlazaName.trim().slice(0, 150),
            lastSupplierId: input.supplierId,
            lastSupplierName: input.supplierName.trim().slice(0, 150),
            lastTransporterId: input.transporterId,
            lastTransporterName: input.transporterName.trim().slice(0, 150),
            lastLocationId: input.locationId,
            lastLocationName: input.locationName.trim().slice(0, 150),
            lastMaterialId: input.materialId,
            lastMaterialName: input.materialName.trim().slice(0, 150),
            lastWeightUnit: input.weightUnit,
            updatedAt: serverTimestamp(),
          });
        }
      }

      tx.set(doc(db, 'activityLogs', logId), {
        id: logId,
        userId: actor.uid,
        userName: actor.name.slice(0, 120),
        action: 'VEHICLE_ENTRY_EDITED',
        entityType: 'vehicleEntries',
        recordId: existingEntry.id,
        details: `Edited entry ${existingEntry.id} (${vehicleDisplay}, RST: ${rstDisplay})`,
        changedFields: changedFields.length > 0 ? changedFields : ['metadata'],
        timestamp: serverTimestamp(),
      });
    });
  } catch (error) {
    if (error instanceof Error && error.message.includes('Duplicate RST Number')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, `vehicleEntries/${existingEntry.id}`);
  }
}

export async function archiveVehicleEntry(entry: VehicleEntry, actor: ActorInfo): Promise<void> {
  const nextStatus = entry.status === 'active' ? 'archived' : 'active';
  const sign = nextStatus === 'archived' ? -1 : 1;
  const logId = generateSafeId('log');

  try {
    await runTransaction(db, async (tx) => {
      const entryRef = doc(db, 'vehicleEntries', entry.id);
      const rstRef = doc(db, 'rstRegistry', entry.normalizedRstNumber);
      const vehRef = doc(db, 'vehicles', entry.normalizedVehicleNumber);

      const [rstSnap, vehSnap] = await Promise.all([tx.get(rstRef), tx.get(vehRef)]);

      tx.update(entryRef, {
        status: nextStatus,
        updatedBy: actor.uid,
        updatedByName: actor.name.slice(0, 120),
        updatedAt: serverTimestamp(),
      });

      if (rstSnap.exists()) {
        // Keep RST registry lock intact when archived so RST cannot be reused
        tx.update(rstRef, {
          status: nextStatus,
          updatedAt: serverTimestamp(),
        });
      }

      if (vehSnap.exists()) {
        const prev = vehSnap.data() as VehicleSummary;
        tx.update(vehRef, {
          totalEntries: Math.max(0, prev.totalEntries + sign),
          totalGrossWeightKg: Math.max(0, prev.totalGrossWeightKg + sign * entry.grossWeightKg),
          totalTareWeightKg: Math.max(0, prev.totalTareWeightKg + sign * entry.tareWeightKg),
          totalNetWeightKg: Math.max(0, prev.totalNetWeightKg + sign * entry.netWeightKg),
          totalCharges: Math.max(0, prev.totalCharges + sign * entry.totalCharge),
          updatedAt: serverTimestamp(),
        });
      }

      tx.set(doc(db, 'activityLogs', logId), {
        id: logId,
        userId: actor.uid,
        userName: actor.name.slice(0, 120),
        action: nextStatus === 'archived' ? 'VEHICLE_ENTRY_ARCHIVED' : 'VEHICLE_ENTRY_RESTORED',
        entityType: 'vehicleEntries',
        recordId: entry.id,
        details: `${nextStatus === 'archived' ? 'Archived' : 'Restored'} entry ${entry.id} (${entry.vehicleNumber}, RST: ${entry.rstNumber})`,
        changedFields: ['status'],
        timestamp: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `vehicleEntries/${entry.id}`);
  }
}

export async function deleteVehicleEntryPermanently(
  entry: VehicleEntry,
  actor: ActorInfo
): Promise<void> {
  const logId = generateSafeId('log');
  try {
    await runTransaction(db, async (tx) => {
      const entryRef = doc(db, 'vehicleEntries', entry.id);
      const rstRef = doc(db, 'rstRegistry', entry.normalizedRstNumber);
      const vehRef = doc(db, 'vehicles', entry.normalizedVehicleNumber);

      const [rstSnap, vehSnap] = await Promise.all([tx.get(rstRef), tx.get(vehRef)]);

      tx.delete(entryRef);
      if (rstSnap.exists()) {
        tx.delete(rstRef);
      }

      if (vehSnap.exists() && entry.status === 'active') {
        const prev = vehSnap.data() as VehicleSummary;
        tx.update(vehRef, {
          totalEntries: Math.max(0, prev.totalEntries - 1),
          totalGrossWeightKg: Math.max(0, prev.totalGrossWeightKg - entry.grossWeightKg),
          totalTareWeightKg: Math.max(0, prev.totalTareWeightKg - entry.tareWeightKg),
          totalNetWeightKg: Math.max(0, prev.totalNetWeightKg - entry.netWeightKg),
          totalCharges: Math.max(0, prev.totalCharges - entry.totalCharge),
          updatedAt: serverTimestamp(),
        });
      }

      tx.set(doc(db, 'activityLogs', logId), {
        id: logId,
        userId: actor.uid,
        userName: actor.name.slice(0, 120),
        action: 'VEHICLE_ENTRY_DELETED_PERMANENTLY',
        entityType: 'vehicleEntries',
        recordId: entry.id,
        details: `Permanently deleted entry ${entry.id} (${entry.vehicleNumber}, RST: ${entry.rstNumber})`,
        changedFields: ['deleted'],
        timestamp: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `vehicleEntries/${entry.id}`);
  }
}

export async function fetchArchivedEntries(): Promise<VehicleEntry[]> {
  try {
    const q = query(collection(db, 'vehicleEntries'), where('status', '==', 'archived'));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as VehicleEntry)
      .sort((a, b) => b.entryTimestamp - a.entryTimestamp);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'vehicleEntries');
  }
}

export interface GlobalSearchResult {
  matchedBy: 'rst' | 'vehicle';
  matchedVehicles: VehicleSummary[];
  selectedVehicleNumber: string | null;
  entries: VehicleEntry[];
}

/**
 * Fast, indexed Firestore search by RST number, full vehicle number, or partial vehicle prefix.
 */
export async function globalVehicleOrRstSearch(rawQuery: string): Promise<GlobalSearchResult> {
  const cleaned = rawQuery.trim().toUpperCase().replace(/\s+/g, '');
  if (!cleaned) {
    return { matchedBy: 'vehicle', matchedVehicles: [], selectedVehicleNumber: null, entries: [] };
  }

  const rstNorm = normalizeRstNumber(cleaned);
  const vehNorm = normalizeVehicleNumber(cleaned);

  // 1. Check direct RST registry lookup O(1)
  if (rstNorm) {
    try {
      const rstSnap = await getDoc(doc(db, 'rstRegistry', rstNorm));
      if (rstSnap.exists()) {
        const rstData = rstSnap.data() as RstRegistryEntry;
        const entrySnap = await getDoc(doc(db, 'vehicleEntries', rstData.entryId));
        if (entrySnap.exists()) {
          const entry = entrySnap.data() as VehicleEntry;
          const vehSnap = await getDoc(doc(db, 'vehicles', entry.normalizedVehicleNumber));
          return {
            matchedBy: 'rst',
            matchedVehicles: vehSnap.exists() ? [vehSnap.data() as VehicleSummary] : [],
            selectedVehicleNumber: entry.vehicleNumber,
            entries: [entry],
          };
        }
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `rstRegistry/${rstNorm}`);
    }
  }

  // 2. Indexed prefix search on vehicles collection (does not download full database)
  let matchedVehicles: VehicleSummary[] = [];
  if (vehNorm.length >= 1) {
    try {
      const vq = query(
        collection(db, 'vehicles'),
        where('lastWeightUnit', 'in', ['KG', 'Ton']),
        where('normalizedVehicleNumber', '>=', vehNorm),
        where('normalizedVehicleNumber', '<=', `${vehNorm}\uf8ff`),
        limit(25)
      );
      const vSnap = await getDocs(vq);
      matchedVehicles = vSnap.docs.map((d) => d.data() as VehicleSummary);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'vehicles');
    }
  }

  // 3. Also check substring match on vehicles if prefix yielded 0 (e.g. searching last 4 digits like "4321")
  if (matchedVehicles.length === 0 && vehNorm.length >= 2) {
    try {
      const fallbackQ = query(
        collection(db, 'vehicles'),
        where('lastWeightUnit', 'in', ['KG', 'Ton']),
        limit(150)
      );
      const snap = await getDocs(fallbackQ);
      matchedVehicles = snap.docs
        .map((d) => d.data() as VehicleSummary)
        .filter((v) => v.normalizedVehicleNumber.includes(vehNorm));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'vehicles');
    }
  }

  // 4. Fetch historical records for the top matched vehicle (or exact vehicle match)
  const exactMatch =
    matchedVehicles.find((v) => v.normalizedVehicleNumber === vehNorm) ?? matchedVehicles[0];

  let entries: VehicleEntry[] = [];
  if (exactMatch) {
    try {
      const eq = query(
        collection(db, 'vehicleEntries'),
        where('status', '==', 'active'),
        where('normalizedVehicleNumber', '==', exactMatch.normalizedVehicleNumber)
      );
      const eSnap = await getDocs(eq);
      entries = eSnap.docs
        .map((d) => d.data() as VehicleEntry)
        .sort((a, b) => b.entryTimestamp - a.entryTimestamp);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'vehicleEntries');
    }
  }

  return {
    matchedBy: 'vehicle',
    matchedVehicles,
    selectedVehicleNumber: exactMatch?.vehicleNumber ?? null,
    entries,
  };
}

export async function fetchVehicleHistory(normalizedVehicleNumber: string): Promise<VehicleEntry[]> {
  try {
    const eq = query(
      collection(db, 'vehicleEntries'),
      where('status', '==', 'active'),
      where('normalizedVehicleNumber', '==', normalizedVehicleNumber)
    );
    const snap = await getDocs(eq);
    return snap.docs
      .map((d) => d.data() as VehicleEntry)
      .sort((a, b) => b.entryTimestamp - a.entryTimestamp);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'vehicleEntries');
  }
}
