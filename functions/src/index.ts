import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { v1 as firestoreAdmin } from '@google-cloud/firestore';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { onSchedule } from 'firebase-functions/v2/scheduler';

initializeApp();

const adminAuth = getAuth();
const db = getFirestore();

async function assertAdmin(uid: string | undefined): Promise<void> {
  if (!uid) {
    throw new HttpsError('unauthenticated', 'Authentication required.');
  }
  const adminSnap = await db.collection('admins').doc(uid).get();
  if (!adminSnap.exists) {
    throw new HttpsError('permission-denied', 'Administrator privileges required.');
  }
}

/**
 * Privileged Admin User Provisioning Cloud Function (Blaze Plan).
 */
export const createManagedUser = onCall(async (request) => {
  await assertAdmin(request.auth?.uid);

  const { fullName, email, password, role, canEditEntries, defaultWeightUnit } =
    request.data as {
      fullName: string;
      email: string;
      password: string;
      role: 'admin' | 'operator';
      canEditEntries: boolean;
      defaultWeightUnit: 'KG' | 'Ton';
    };

  if (!fullName || !email || !password || password.length < 6) {
    throw new HttpsError('invalid-argument', 'Valid name, email, and 6+ char password required.');
  }

  const userRecord = await adminAuth.createUser({
    email: email.trim().toLowerCase(),
    password,
    displayName: fullName.trim(),
    emailVerified: true,
  });

  await adminAuth.setCustomUserClaims(userRecord.uid, { role });

  const batch = db.batch();
  batch.set(db.collection('users').doc(userRecord.uid), {
    uid: userRecord.uid,
    fullName: fullName.trim(),
    email: email.trim().toLowerCase(),
    role,
    status: 'active',
    canEditEntries: role === 'admin' ? true : Boolean(canEditEntries),
    defaultWeightUnit: defaultWeightUnit === 'KG' ? 'KG' : 'Ton',
    createdBy: request.auth!.uid,
    createdByName: request.auth!.token.name || request.auth!.token.email || 'Admin',
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });

  if (role === 'admin') {
    batch.set(db.collection('admins').doc(userRecord.uid), {
      uid: userRecord.uid,
      email: email.trim().toLowerCase(),
      grantedBy: request.auth!.uid,
      createdAt: FieldValue.serverTimestamp(),
    });
  }

  await batch.commit();
  return { uid: userRecord.uid };
});

/**
 * Scheduled Daily Firestore Backup Export (runs at 02:00 AM IST).
 * Requires BACKUP_BUCKET_URI environment variable and Cloud Scheduler on Blaze plan.
 */
export const scheduledFirestoreBackup = onSchedule(
  {
    schedule: '0 2 * * *',
    timeZone: 'Asia/Kolkata',
  },
  async () => {
    const bucketUri = process.env.BACKUP_BUCKET_URI;
    if (!bucketUri) {
      console.warn('BACKUP_BUCKET_URI not configured; skipping scheduled export.');
      return;
    }
    const client = new firestoreAdmin.FirestoreAdminClient();
    const projectId = process.env.GCLOUD_PROJECT || process.env.GCP_PROJECT;
    const databaseName = client.databasePath(projectId!, '(default)');
    await client.exportDocuments({
      name: databaseName,
      outputUriPrefix: `${bucketUri}/${new Date().toISOString().slice(0, 10)}`,
      collectionIds: [],
    });
  }
);
