import {
  createUserWithEmailAndPassword,
  getAuth,
  sendEmailVerification,
  sendPasswordResetEmail,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, getSecondaryApp } from '@/src/firebase/firebaseConfig';
import { handleFirestoreError, OperationType } from '@/src/firebase/errorHandler';
import type { AccountStatus, UserProfile, UserRole, WeightUnit } from '@/src/types';
import { generateSafeId, normalizeMasterName } from '@/src/utils/formatters';

export const BOOTSTRAP_ADMIN_EMAIL = 'prakashinfosys1234@gmail.com';

export async function ensureBootstrapAdminProfile(firebaseUser: User): Promise<UserProfile | null> {
  const userRef = doc(db, 'users', firebaseUser.uid);
  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }

    const email = (firebaseUser.email ?? '').toLowerCase();
    if (email === BOOTSTRAP_ADMIN_EMAIL && firebaseUser.emailVerified) {
      const fullName = firebaseUser.displayName?.trim() || 'CTC System Administrator';
      const batch = writeBatch(db);
      const adminRef = doc(db, 'admins', firebaseUser.uid);
      const operatorRef = doc(db, 'operators', firebaseUser.uid);
      const settingsRef = doc(db, 'settings', 'app');
      const settingsSnap = await getDoc(settingsRef);
      const logId = generateSafeId('log');

      const profileData = {
        uid: firebaseUser.uid,
        fullName: fullName.slice(0, 120),
        email: email.slice(0, 160),
        role: 'admin' as const,
        status: 'active' as const,
        canEditEntries: true,
        defaultWeightUnit: 'Ton' as const,
        createdBy: firebaseUser.uid,
        createdByName: fullName.slice(0, 120),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        lastLoginAt: serverTimestamp(),
      };

      batch.set(adminRef, {
        uid: firebaseUser.uid,
        email,
        grantedBy: firebaseUser.uid,
        createdAt: serverTimestamp(),
      });
      batch.set(userRef, profileData);
      batch.set(operatorRef, {
        id: firebaseUser.uid,
        name: fullName.slice(0, 150),
        normalizedName: normalizeMasterName(fullName).slice(0, 150),
        code: 'ADMIN',
        status: 'active',
        usageCount: 0,
        linkedUserId: firebaseUser.uid,
        createdBy: firebaseUser.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      if (!settingsSnap.exists()) {
        batch.set(settingsRef, {
          companyName: 'CTC Transport Management System',
          defaultWeightUnit: 'Ton',
          dateFormat: 'DD-MM-YYYY',
          currency: 'INR',
          timezone: 'Asia/Kolkata',
          allowOperatorMasterAdd: true,
          updatedBy: firebaseUser.uid,
          updatedAt: serverTimestamp(),
        });
      }
      batch.set(doc(db, 'activityLogs', logId), {
        id: logId,
        userId: firebaseUser.uid,
        userName: fullName.slice(0, 120),
        action: 'ADMIN_BOOTSTRAPPED',
        entityType: 'users',
        recordId: firebaseUser.uid,
        details: `Initial administrator account provisioned for ${email}`,
        changedFields: ['role', 'status'],
        timestamp: serverTimestamp(),
      });

      await batch.commit();
      return { ...profileData, createdAt: null, updatedAt: null, lastLoginAt: null };
    }
    return null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${firebaseUser.uid}`);
  }
}

export async function recordUserLastLogin(uid: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid), {
      lastLoginAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal if profile doesn't exist yet
  }
}

export async function fetchAllUsers(): Promise<UserProfile[]> {
  try {
    const snap = await getDocs(collection(db, 'users'));
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

export async function createUserAccountByAdmin(
  params: {
    fullName: string;
    email: string;
    temporaryPassword: string;
    role: UserRole;
    canEditEntries: boolean;
    defaultWeightUnit: WeightUnit;
  },
  actor: { uid: string; name: string }
): Promise<UserProfile> {
  const fullName = params.fullName.trim();
  const email = params.email.trim().toLowerCase();

  if (fullName.length < 2) throw new Error('Full Name must be at least 2 characters.');
  if (!email.includes('@')) throw new Error('Valid email address is required.');
  if (params.temporaryPassword.length < 6) {
    throw new Error('Initial password must be at least 6 characters.');
  }

  const secondary = getSecondaryApp();
  const secondaryAuth = getAuth(secondary.app);

  let newUid = '';
  try {
    const cred = await createUserWithEmailAndPassword(
      secondaryAuth,
      email,
      params.temporaryPassword
    );
    newUid = cred.user.uid;
    await updateProfile(cred.user, { displayName: fullName });
    try {
      await sendEmailVerification(cred.user);
    } catch {
      // Verification email best-effort; user can resend on first login
    }
    await signOut(secondaryAuth);
  } finally {
    await secondary.dispose();
  }

  const logId = generateSafeId('log');
  const profileData = {
    uid: newUid,
    fullName: fullName.slice(0, 120),
    email: email.slice(0, 160),
    role: params.role,
    status: 'active' as const,
    canEditEntries: params.role === 'admin' ? true : params.canEditEntries,
    defaultWeightUnit: params.defaultWeightUnit,
    createdBy: actor.uid,
    createdByName: actor.name.slice(0, 120),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'users', newUid), profileData);

    if (params.role === 'admin') {
      batch.set(doc(db, 'admins', newUid), {
        uid: newUid,
        email,
        grantedBy: actor.uid,
        createdAt: serverTimestamp(),
      });
    }

    batch.set(doc(db, 'operators', newUid), {
      id: newUid,
      name: fullName.slice(0, 150),
      normalizedName: normalizeMasterName(fullName).slice(0, 150),
      code: params.role === 'admin' ? 'ADMIN' : 'OPR',
      status: 'active',
      usageCount: 0,
      linkedUserId: newUid,
      createdBy: actor.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'activityLogs', logId), {
      id: logId,
      userId: actor.uid,
      userName: actor.name.slice(0, 120),
      action: 'USER_CREATED',
      entityType: 'users',
      recordId: newUid,
      details: `Created ${params.role} user ${fullName} (${email})`,
      changedFields: ['fullName', 'email', 'role', 'status'],
      timestamp: serverTimestamp(),
    });

    await batch.commit();
    return { ...profileData, createdAt: null, updatedAt: null, lastLoginAt: null };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `users/${newUid}`);
  }
}

export async function updateUserAccountByAdmin(
  target: UserProfile,
  updates: {
    fullName: string;
    role: UserRole;
    status: AccountStatus;
    canEditEntries: boolean;
    defaultWeightUnit: WeightUnit;
  },
  actor: { uid: string; name: string }
): Promise<void> {
  const fullName = updates.fullName.trim();
  if (fullName.length < 2) throw new Error('Full Name is required.');

  const changedFields: string[] = [];
  if (target.fullName !== fullName) changedFields.push('fullName');
  if (target.role !== updates.role) changedFields.push('role');
  if (target.status !== updates.status) changedFields.push('status');
  if (target.canEditEntries !== updates.canEditEntries) changedFields.push('canEditEntries');

  const action =
    target.status !== updates.status && updates.status === 'inactive'
      ? 'USER_DEACTIVATED'
      : target.role !== updates.role
        ? 'USER_ROLE_CHANGED'
        : 'USER_UPDATED';

  const logId = generateSafeId('log');

  try {
    await updateDoc(doc(db, 'users', target.uid), {
      fullName: fullName.slice(0, 120),
      role: updates.role,
      status: updates.status,
      canEditEntries: updates.role === 'admin' ? true : updates.canEditEntries,
      defaultWeightUnit: updates.defaultWeightUnit,
      updatedAt: serverTimestamp(),
    });

    const adminRef = doc(db, 'admins', target.uid);
    if (updates.role === 'admin' && updates.status === 'active') {
      const adminSnap = await getDoc(adminRef);
      if (!adminSnap.exists()) {
        await setDoc(adminRef, {
          uid: target.uid,
          email: target.email,
          grantedBy: actor.uid,
          createdAt: serverTimestamp(),
        });
      }
    } else if (target.uid !== actor.uid) {
      const adminSnap = await getDoc(adminRef);
      if (adminSnap.exists()) {
        await deleteDoc(adminRef);
      }
    }

    const opRef = doc(db, 'operators', target.uid);
    const opSnap = await getDoc(opRef);
    if (opSnap.exists()) {
      await updateDoc(opRef, {
        name: fullName.slice(0, 150),
        normalizedName: normalizeMasterName(fullName).slice(0, 150),
        status: updates.status,
        updatedAt: serverTimestamp(),
      });
    }

    await setDoc(doc(db, 'activityLogs', logId), {
      id: logId,
      userId: actor.uid,
      userName: actor.name.slice(0, 120),
      action,
      entityType: 'users',
      recordId: target.uid,
      details: `Updated user ${target.email}: role=${updates.role}, status=${updates.status}`,
      changedFields: changedFields.length > 0 ? changedFields : ['updatedAt'],
      timestamp: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${target.uid}`);
  }
}

export async function updateOwnUserPreferences(
  uid: string,
  updates: { fullName: string; defaultWeightUnit: WeightUnit }
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid), {
      fullName: updates.fullName.trim().slice(0, 120),
      defaultWeightUnit: updates.defaultWeightUnit,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function triggerPasswordReset(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim().toLowerCase());
}
