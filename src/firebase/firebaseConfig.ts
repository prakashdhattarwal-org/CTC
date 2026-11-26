import { initializeApp, getApps, deleteApp, type FirebaseApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  doc,
  getDocFromServer,
} from 'firebase/firestore';
import firebaseAppletConfig from '../../firebase-applet-config.json';

const env: Partial<ImportMetaEnv> =
  typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env : {};

function cleanEnvValue(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function isValidCustomFirebaseEnv(): boolean {
  const apiKey = cleanEnvValue(env.VITE_FIREBASE_API_KEY);
  const projectId = cleanEnvValue(env.VITE_FIREBASE_PROJECT_ID);
  const authDomain = cleanEnvValue(env.VITE_FIREBASE_AUTH_DOMAIN);
  const appId = cleanEnvValue(env.VITE_FIREBASE_APP_ID);

  return (
    /^AIza[0-9A-Za-z_-]{25,}$/.test(apiKey) &&
    /^[a-z][a-z0-9-]{3,}$/.test(projectId) &&
    authDomain.includes('.') &&
    /^\d+:\d+:web:[0-9a-fA-F]+$/.test(appId)
  );
}

const usingCustomEnvConfig = isValidCustomFirebaseEnv();
const rawCustomDbId = cleanEnvValue(env.VITE_FIREBASE_DATABASE_ID);

export const firebaseConfig = usingCustomEnvConfig
  ? {
      apiKey: cleanEnvValue(env.VITE_FIREBASE_API_KEY),
      authDomain: cleanEnvValue(env.VITE_FIREBASE_AUTH_DOMAIN),
      projectId: cleanEnvValue(env.VITE_FIREBASE_PROJECT_ID),
      storageBucket:
        cleanEnvValue(env.VITE_FIREBASE_STORAGE_BUCKET) ||
        `${cleanEnvValue(env.VITE_FIREBASE_PROJECT_ID)}.firebasestorage.app`,
      messagingSenderId: cleanEnvValue(env.VITE_FIREBASE_MESSAGING_SENDER_ID),
      appId: cleanEnvValue(env.VITE_FIREBASE_APP_ID),
      firestoreDatabaseId:
        rawCustomDbId && rawCustomDbId !== '1234' ? rawCustomDbId : '(default)',
    }
  : {
      apiKey: firebaseAppletConfig.apiKey,
      authDomain: firebaseAppletConfig.authDomain,
      projectId: firebaseAppletConfig.projectId,
      storageBucket: firebaseAppletConfig.storageBucket,
      messagingSenderId: firebaseAppletConfig.messagingSenderId,
      appId: firebaseAppletConfig.appId,
      firestoreDatabaseId: firebaseAppletConfig.firestoreDatabaseId || '(default)',
    };

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId
);

const app = getApps().find((a) => a.name === '[DEFAULT]') ?? initializeApp(firebaseConfig);

export const db = (() => {
  try {
    return initializeFirestore(
      app,
      { experimentalForceLongPolling: true },
      firebaseConfig.firestoreDatabaseId
    );
  } catch {
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
})();

export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

/**
 * Creates a short-lived secondary Firebase App instance so Admins can provision
 * new Operator/Admin accounts without disrupting the active Admin auth session.
 */
export function getSecondaryApp(): { app: FirebaseApp; dispose: () => Promise<void> } {
  const name = `ctc-admin-provision-${Date.now()}`;
  const secondaryApp = initializeApp(firebaseConfig, name);
  return {
    app: secondaryApp,
    dispose: async () => {
      try {
        await deleteApp(secondaryApp);
      } catch {
        // Ignore disposal errors
      }
    },
  };
}

/**
 * Startup connectivity validation required by Firebase integration guidelines.
 */
export async function testFirestoreConnection(): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return false;
  }

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      await getDocFromServer(doc(db, 'test', 'connection'));
      return true;
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (msg.includes('the client is offline')) {
        if (attempt === 0) {
          await new Promise((r) => setTimeout(r, 1200));
          continue;
        }
        console.warn('Firestore connection check reported offline; retrying on demand.');
        return false;
      }
      // Permission denied or missing test doc confirms live server reachability
      return true;
    }
  }
  return true;
}

void testFirestoreConnection();
