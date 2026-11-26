import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '@/src/firebase/firebaseConfig';
import { handleFirestoreError, OperationType } from '@/src/firebase/errorHandler';
import type { AppSettings } from '@/src/types';
import { generateSafeId } from '@/src/utils/formatters';

export const DEFAULT_APP_SETTINGS: Omit<AppSettings, 'updatedBy' | 'updatedAt'> = {
  companyName: 'CTC Transport Management System',
  defaultWeightUnit: 'Ton',
  dateFormat: 'DD-MM-YYYY',
  currency: 'INR',
  timezone: 'Asia/Kolkata',
  allowOperatorMasterAdd: true,
};

export async function fetchAppSettings(): Promise<AppSettings> {
  try {
    const snap = await getDoc(doc(db, 'settings', 'app'));
    if (snap.exists()) {
      return snap.data() as AppSettings;
    }
    return { ...DEFAULT_APP_SETTINGS, updatedBy: 'system', updatedAt: null };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'settings/app');
  }
}

export async function saveAppSettings(
  settings: Omit<AppSettings, 'updatedBy' | 'updatedAt'>,
  actor: { uid: string; name: string }
): Promise<void> {
  try {
    await setDoc(doc(db, 'settings', 'app'), {
      ...settings,
      updatedBy: actor.uid,
      updatedAt: serverTimestamp(),
    });

    const logId = generateSafeId('log');
    await setDoc(doc(db, 'activityLogs', logId), {
      id: logId,
      userId: actor.uid,
      userName: actor.name.slice(0, 120),
      action: 'SETTINGS_UPDATED',
      entityType: 'settings',
      recordId: 'app',
      details: `Updated application defaults (Unit: ${settings.defaultWeightUnit}, Operator Master Add: ${settings.allowOperatorMasterAdd})`,
      changedFields: ['defaultWeightUnit', 'allowOperatorMasterAdd', 'companyName'],
      timestamp: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'settings/app');
  }
}
