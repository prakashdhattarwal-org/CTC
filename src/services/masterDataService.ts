import {
  collection,
  doc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db } from '@/src/firebase/firebaseConfig';
import { handleFirestoreError, OperationType } from '@/src/firebase/errorHandler';
import type { AccountStatus, MasterCategory, MasterItem } from '@/src/types';
import { generateSafeId, normalizeMasterName } from '@/src/utils/formatters';

export const MASTER_CATEGORY_LABELS: Record<MasterCategory, string> = {
  tollPlazas: 'Toll Plazas',
  suppliers: 'Suppliers',
  transporters: 'Transporters',
  locations: 'Locations',
  materials: 'Materials',
  operators: 'Operators',
};

export async function createMasterItem(
  category: MasterCategory,
  params: {
    name: string;
    code?: string;
    linkedUserId?: string;
    customId?: string;
    actorUid: string;
    actorName: string;
  }
): Promise<MasterItem> {
  const trimmedName = params.name.trim();
  const normalizedName = normalizeMasterName(trimmedName);

  if (!trimmedName) {
    throw new Error('Name is required.');
  }

  // Prevent duplicates by normalizedName
  const existingQ = query(
    collection(db, category),
    where('status', 'in', ['active', 'inactive']),
    where('normalizedName', '==', normalizedName)
  );
  let dupSnap;
  try {
    dupSnap = await getDocs(existingQ);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, category);
  }

  if (!dupSnap.empty) {
    throw new Error(`"${trimmedName}" already exists in ${MASTER_CATEGORY_LABELS[category]}.`);
  }

  const id = params.customId ?? generateSafeId('mst');
  const logId = generateSafeId('log');
  const item: Omit<MasterItem, 'createdAt' | 'updatedAt'> = {
    id,
    name: trimmedName.slice(0, 150),
    normalizedName: normalizedName.slice(0, 150),
    code: (params.code ?? '').trim().toUpperCase().slice(0, 40),
    status: 'active',
    usageCount: 0,
    linkedUserId: (params.linkedUserId ?? '').slice(0, 128),
    createdBy: params.actorUid,
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, category, id), {
      ...item,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'activityLogs', logId), {
      id: logId,
      userId: params.actorUid,
      userName: params.actorName.slice(0, 120),
      action: 'MASTER_DATA_CREATED',
      entityType: category,
      recordId: id,
      details: `Created ${MASTER_CATEGORY_LABELS[category]} record: ${trimmedName}`,
      changedFields: ['name', 'code', 'status'],
      timestamp: serverTimestamp(),
    });
    await batch.commit();
    return { ...item, createdAt: null, updatedAt: null };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${category}/${id}`);
  }
}

export async function updateMasterItem(
  category: MasterCategory,
  item: MasterItem,
  updates: { name: string; code: string },
  actor: { uid: string; name: string }
): Promise<void> {
  const trimmedName = updates.name.trim();
  const normalizedName = normalizeMasterName(trimmedName);

  if (!trimmedName) {
    throw new Error('Name is required.');
  }

  if (normalizedName !== item.normalizedName) {
    const dupQ = query(
      collection(db, category),
      where('status', 'in', ['active', 'inactive']),
      where('normalizedName', '==', normalizedName)
    );
    try {
      const dupSnap = await getDocs(dupQ);
      if (dupSnap.docs.some((d) => d.id !== item.id)) {
        throw new Error(`"${trimmedName}" already exists in ${MASTER_CATEGORY_LABELS[category]}.`);
      }
    } catch (error) {
      if (error instanceof Error && error.message.includes('already exists')) throw error;
      handleFirestoreError(error, OperationType.LIST, category);
    }
  }

  const logId = generateSafeId('log');
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, category, item.id), {
      name: trimmedName.slice(0, 150),
      normalizedName: normalizedName.slice(0, 150),
      code: updates.code.trim().toUpperCase().slice(0, 40),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'activityLogs', logId), {
      id: logId,
      userId: actor.uid,
      userName: actor.name.slice(0, 120),
      action: 'MASTER_DATA_UPDATED',
      entityType: category,
      recordId: item.id,
      details: `Updated ${MASTER_CATEGORY_LABELS[category]} "${item.name}" to "${trimmedName}"`,
      changedFields: ['name', 'code'],
      timestamp: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${category}/${item.id}`);
  }
}

export async function toggleMasterItemStatus(
  category: MasterCategory,
  item: MasterItem,
  nextStatus: AccountStatus,
  actor: { uid: string; name: string }
): Promise<void> {
  const logId = generateSafeId('log');
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, category, item.id), {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'activityLogs', logId), {
      id: logId,
      userId: actor.uid,
      userName: actor.name.slice(0, 120),
      action: nextStatus === 'inactive' ? 'MASTER_DATA_DEACTIVATED' : 'MASTER_DATA_ACTIVATED',
      entityType: category,
      recordId: item.id,
      details: `${nextStatus === 'inactive' ? 'Deactivated' : 'Activated'} ${MASTER_CATEGORY_LABELS[category]}: ${item.name}`,
      changedFields: ['status'],
      timestamp: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${category}/${item.id}`);
  }
}

export async function touchMasterUsage(category: MasterCategory, itemId: string, delta: number) {
  // Handled cleanly inside entry transactions or lightweight update
  try {
    await updateDoc(doc(db, category, itemId), {
      usageCount: Math.max(0, delta),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking fallback
  }
}
