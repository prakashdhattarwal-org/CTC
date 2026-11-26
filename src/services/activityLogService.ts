import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { db } from '@/src/firebase/firebaseConfig';
import { handleFirestoreError, OperationType } from '@/src/firebase/errorHandler';
import type { ActivityLog } from '@/src/types';
import { generateSafeId } from '@/src/utils/formatters';

export interface LogActivityParams {
  userId: string;
  userName: string;
  action: string;
  entityType: string;
  recordId: string;
  details: string;
  changedFields?: string[];
}

export async function recordActivityLog(params: LogActivityParams): Promise<void> {
  const id = generateSafeId('log');
  const path = `activityLogs/${id}`;
  try {
    await setDoc(doc(db, 'activityLogs', id), {
      id,
      userId: params.userId,
      userName: params.userName.slice(0, 120),
      action: params.action.slice(0, 80),
      entityType: params.entityType.slice(0, 60),
      recordId: params.recordId.slice(0, 128),
      details: params.details.slice(0, 1000),
      changedFields: (params.changedFields ?? []).slice(0, 30),
      timestamp: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchActivityLogs(maxRows = 250): Promise<ActivityLog[]> {
  const path = 'activityLogs';
  try {
    const q = query(
      collection(db, 'activityLogs'),
      orderBy('timestamp', 'desc'),
      limit(maxRows)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ActivityLog);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
