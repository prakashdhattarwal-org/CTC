# CTC – Transport Management System

Production web application for managing commercial vehicle entries, toll plaza weighbridge records, weights (`KG` & `Ton`), suppliers, transporters, locations, materials, operators, transport charges (`INR`), and instant historical vehicle search.

---

## Technology Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS, Lucide Icons, Recharts
- **Database & Auth**: Firebase Firestore + Firebase Authentication
- **Exports**: `xlsx` (Excel), CSV, `jspdf` + `jspdf-autotable` (PDF), and A4 Printable Receipts
- **Hosting**: Vercel (SPA with `vercel.json` rewrites)

---

## 1. Environment Variables (`ctctransport-5782f`)

Copy `.env.example` to `.env.local` for local development or configure these variables in **Vercel → Settings → Environment Variables** using the Web App SDK values from **Firebase Console (`ctctransport-5782f`) → Project Settings → Your apps**:

```env
VITE_FIREBASE_API_KEY=<your-web-api-key>
VITE_FIREBASE_AUTH_DOMAIN=ctctransport-5782f.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=ctctransport-5782f
VITE_FIREBASE_STORAGE_BUCKET=ctctransport-5782f.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=<your-messaging-sender-id>
VITE_FIREBASE_APP_ID=<your-web-app-id>
VITE_FIREBASE_DATABASE_ID=(default)
```

> **Note**: When `VITE_FIREBASE_PROJECT_ID` and `VITE_FIREBASE_API_KEY` are set, `src/firebase/firebaseConfig.ts` uses those environment variables and defaults `firestoreDatabaseId` to `(default)`.

---

## 2. Firebase Setup & Authentication (`ctctransport-5782f`)

### Enable Email/Password & Google Authentication
1. Open [Firebase Console (`ctctransport-5782f`)](https://console.firebase.google.com/project/ctctransport-5782f).
2. Create a **Firestore Database** in Native mode (default database `(default)`).
3. Go to **Authentication → Sign-in method** and enable **Email/Password** (and optionally **Google**).
4. Under **Authentication → Settings → Authorized domains**, add your deployed Vercel domain (e.g., `ctc-transport.vercel.app`) and any preview domains.

### Initial Admin Provisioning
- The primary administrator email (`prakashinfosys1234@gmail.com`) is automatically provisioned as an Admin on first verified sign-in (creating `/users/{uid}`, `/admins/{uid}`, and `/operators/{uid}`).
- Once logged in as Admin, navigate to **User Management** to provision Operator accounts or promote additional Admins.
- Firestore Security Rules (`firestore.rules`) strictly prevent users from granting themselves `admin` roles or modifying `role`, `status`, or `canEditEntries` fields.

### Deploying Firestore Rules & Indexes to `ctctransport-5782f`
`.firebaserc` and `firebase.json` are already configured for `ctctransport-5782f`:
```bash
npx firebase-tools login
npx firebase-tools deploy --only firestore:rules,firestore:indexes --project ctctransport-5782f
```

---

## 3. Global RST Uniqueness & Atomic Transactions

- Collection `rstRegistry` uses the normalized uppercase RST number (`[A-Z0-9_-]+`) as the document ID.
- Creating a vehicle entry executes a Firestore `runTransaction` that verifies `rstRegistry/{normalizedRstNumber}` does not exist, reserves the lock, writes `/vehicleEntries/{entryId}`, updates `/vehicles/{normalizedVehicleNumber}`, increments master usage counts, and appends an immutable `/activityLogs/{logId}` entry atomically.
- Archiving a record preserves the `rstRegistry` lock so archived RST numbers cannot be accidentally reused.

---

## 4. Backup & Restoration Procedure

### Manual Exports (Available In-App)
- **Settings → Data Backup & Export** provides one-click full Excel (`.xlsx`) and CSV exports of all active vehicle entries.
- **Reports** and **Vehicle Records** provide filtered Excel, CSV, PDF, and Print exports.

### Scheduled Cloud Firestore Backups (Production Blaze Plan)
1. Deploy the scheduled Cloud Function in `functions/src/index.ts` (`scheduledFirestoreBackup`), which triggers daily at **02:00 AM IST (`Asia/Kolkata`)**.
2. Create a Cloud Storage bucket (e.g. `gs://ctc-transport-backups`) and set `BACKUP_BUCKET_URI` in Cloud Functions environment variables.
3. Grant the default service account `roles/datastore.importExportAdmin` and `roles/storage.admin` on the backup bucket.
4. **Restoration**: Use `gcloud firestore import gs://ctc-transport-backups/YYYY-MM-DD` to restore into a staging or production Firestore database.

---

## 5. Vercel Deployment Guide

1. Push this repository to **GitHub** (ensure `.env.local` and secrets are excluded via `.gitignore`).
2. Import the repository in **Vercel**:
   - **Framework Preset**: `Vite`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
3. Add all `VITE_FIREBASE_*` environment variables in Vercel → **Settings → Environment Variables**.
4. Deploy. `vercel.json` automatically rewrites all nested SPA routes (`/records`, `/vehicles`, `/reports`, `/receipt/:id`, etc.) to `/index.html`.
5. Add the live Vercel domain to **Firebase Console → Authentication → Settings → Authorized domains**.
6. Verify login, entry creation, RST duplicate rejection, search, and exports in production.
