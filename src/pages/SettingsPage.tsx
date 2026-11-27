import React, { useState } from 'react';
import {
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword,
} from 'firebase/auth';
import { Download, FileSpreadsheet, KeyRound, Save, ShieldCheck } from 'lucide-react';
import { auth, firebaseConfig } from '@/src/firebase/firebaseConfig';
import { useAuth } from '@/src/context/AuthContext';
import { useData } from '@/src/context/DataContext';
import { DotMatrixPrint } from '@/src/components/DotMatrixPrint';
import { PrintConfiguration, type DraftPrintConfig } from '@/src/components/PrintConfiguration';
import {
  DEFAULT_PRINT_CONFIG,
  saveAppSettings,
  savePrintConfig,
} from '@/src/services/settingsService';
import { updateOwnUserPreferences } from '@/src/services/userService';
import type { VehicleEntry, WeightUnit } from '@/src/types';
import {
  entriesToExportRows,
  exportEntriesToExcel,
  exportRowsToCSV,
} from '@/src/utils/formatters';

function toDraftPrintConfig(
  cfg: typeof DEFAULT_PRINT_CONFIG
): DraftPrintConfig {
  return {
    companyName: cfg.companyName,
    branchName: cfg.branchName,
    headerText: cfg.headerText,
    subtitle: cfg.subtitle,
    paperSize: cfg.paperSize,
    paperWidthMm: cfg.paperWidthMm,
    paperHeightMm: cfg.paperHeightMm,
    charactersPerLine: cfg.charactersPerLine,
    fontFamily: cfg.fontFamily,
    fontSizePt: cfg.fontSizePt,
    characterSpacingPx: cfg.characterSpacingPx,
    lineSpacing: cfg.lineSpacing,
    leftMarginMm: cfg.leftMarginMm,
    topMarginMm: cfg.topMarginMm,
    copies: cfg.copies,
    orientation: cfg.orientation,
    headerAlignment: cfg.headerAlignment,
    footerAlignment: cfg.footerAlignment,
    separatorStyle: cfg.separatorStyle,
    autoCut: cfg.autoCut,
    showPreviewBeforePrint: cfg.showPreviewBeforePrint,
    prePrintedForm: cfg.prePrintedForm,
  };
}

const SAMPLE_PREVIEW_ENTRY: VehicleEntry = {
  id: 'ent_sample_preview',
  tollPlazaId: '',
  tollPlazaName: '',
  rstNumber: '6954',
  normalizedRstNumber: '6954',
  vehicleNumber: 'RJ09GC-1453',
  normalizedVehicleNumber: 'RJ09GC-1453',
  supplierId: '',
  supplierName: 'SHRI SINGAJI',
  transporterId: '',
  transporterName: 'SHRI SINGAJI',
  locationId: '',
  locationName: '69+600',
  materialId: '',
  materialName: 'FLYASH',
  grossWeight: 78040,
  tareWeight: 17660,
  netWeight: 60380,
  weightUnit: 'KG',
  grossWeightKg: 78040,
  tareWeightKg: 17660,
  netWeightKg: 60380,
  grossWeightDate: '2026-11-26',
  grossWeightTime: '15:50',
  tareWeightDate: '2026-11-26',
  tareWeightTime: '17:30',
  entryDate: '2026-11-26',
  entryTime: '17:30',
  entryTimestamp: 1795694400000,
  charge1: 0,
  charge2: 0,
  totalCharge: 0,
  operatorId: '',
  operatorName: '',
  createdBy: 'system',
  createdByName: 'Administrator',
  updatedBy: 'system',
  updatedByName: 'Administrator',
  status: 'active',
};

export const SettingsPage: React.FC = () => {
  const { firebaseUser, profile, isAdmin } = useAuth();
  const { entries, settings, printConfig } = useData();

  // User Profile state
  const [fullName, setFullName] = useState(profile?.fullName || '');
  const [userUnit, setUserUnit] = useState<WeightUnit>(profile?.defaultWeightUnit || 'Ton');
  const [savingProfile, setSavingProfile] = useState(false);

  // Password Change state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);

  // App Defaults (Admin)
  const [companyName, setCompanyName] = useState(settings.companyName);
  const [appDefaultUnit, setAppDefaultUnit] = useState<WeightUnit>(settings.defaultWeightUnit);
  const [allowOperatorMasterAdd, setAllowOperatorMasterAdd] = useState(
    settings.allowOperatorMasterAdd
  );
  const [savingApp, setSavingApp] = useState(false);

  // Dot Matrix Print Configuration (Admin)
  const [draftPrint, setDraftPrint] = useState<DraftPrintConfig>(() =>
    toDraftPrintConfig({ ...DEFAULT_PRINT_CONFIG, ...printConfig })
  );
  const [savingPrint, setSavingPrint] = useState(false);
  const [testPrintOpen, setTestPrintOpen] = useState(false);
  const [samplePreviewOpen, setSamplePreviewOpen] = useState(false);

  React.useEffect(() => {
    setDraftPrint(toDraftPrintConfig({ ...DEFAULT_PRINT_CONFIG, ...printConfig }));
  }, [printConfig]);

  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setSavingProfile(true);
    setError('');
    setMessage('');
    try {
      await updateOwnUserPreferences(profile.uid, {
        fullName,
        defaultWeightUnit: userUnit,
      });
      setMessage('User profile preferences saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !firebaseUser.email) return;
    setError('');
    setMessage('');
    if (newPassword.length < 6) {
      setError('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }

    setChangingPassword(true);
    try {
      const cred = EmailAuthProvider.credential(firebaseUser.email, currentPassword);
      await reauthenticateWithCredential(auth.currentUser!, cred);
      await updatePassword(auth.currentUser!, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setMessage('Password updated successfully.');
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
        setError('Current password is incorrect.');
      } else {
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to update password. Note: Google-only accounts manage passwords via Google.'
        );
      }
    } finally {
      setChangingPassword(false);
    }
  };

  const handleSaveAppSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !isAdmin) return;
    setSavingApp(true);
    setError('');
    setMessage('');
    try {
      await saveAppSettings(
        {
          companyName,
          defaultWeightUnit: appDefaultUnit,
          dateFormat: 'DD-MM-YYYY',
          currency: 'INR',
          timezone: 'Asia/Kolkata',
          allowOperatorMasterAdd,
        },
        { uid: profile.uid, name: profile.fullName }
      );
      setMessage('Application settings updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save application settings.');
    } finally {
      setSavingApp(false);
    }
  };


  const handleSavePrintConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !isAdmin) return;
    setSavingPrint(true);
    setError('');
    setMessage('');
    try {
      await savePrintConfig(draftPrint, { uid: profile.uid, name: profile.fullName });
      setMessage('Print Configuration saved to Firestore across all devices.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save print configuration.');
    } finally {
      setSavingPrint(false);
    }
  };

  const isPasswordProvider = firebaseUser?.providerData.some(
    (p) => p.providerId === 'password'
  );

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {error && (
        <div className="p-3.5 text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl">
          {error}
        </div>
      )}
      {message && (
        <div className="p-3.5 text-sm text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl">
          {message}
        </div>
      )}

      {/* User Profile */}
      <form
        onSubmit={handleSaveProfile}
        className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4"
      >
        <div className="border-b border-slate-100 pb-3">
          <h2 className="font-display text-base font-semibold text-slate-900">User Profile</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Role: {profile?.role === 'admin' ? 'Administrator' : 'Operator'} · Email:{' '}
            {profile?.email}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Preferred Weight Unit
            </label>
            <select
              value={userUnit}
              onChange={(e) => setUserUnit(e.target.value as WeightUnit)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="Ton">Ton</option>
              <option value="KG">KG</option>
            </select>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingProfile}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-900 hover:bg-blue-800 text-white text-xs sm:text-sm font-medium rounded-lg disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {savingProfile ? 'Saving...' : 'Save Profile'}
          </button>
        </div>
      </form>

      {/* Change Password */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
        <div className="border-b border-slate-100 pb-3">
          <h2 className="font-display text-base font-semibold text-slate-900">Change Password</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Update your email/password login credentials.
          </p>
        </div>

        {!isPasswordProvider ? (
          <p className="text-xs text-slate-600">
            You signed in using Google Authentication. Password changes are managed through your
            Google account security settings.
          </p>
        ) : (
          <form onSubmit={handleChangePassword} className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Current Password
              </label>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">New Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Confirm New Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div className="sm:col-span-3 flex justify-end">
              <button
                type="submit"
                disabled={changingPassword}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-medium rounded-lg disabled:opacity-50"
              >
                <KeyRound className="w-4 h-4" />
                {changingPassword ? 'Updating...' : 'Update Password'}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Application Information & Regional Defaults */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
        <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Application Standards & Defaults
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Business formatting rules enforced across CTC Transport Management System.
            </p>
          </div>
          <ShieldCheck className="w-5 h-5 text-blue-900" />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
          <div>
            <div className="text-xs text-slate-500">Currency Format</div>
            <div className="font-medium text-slate-900 mt-0.5">INR (₹)</div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Timezone</div>
            <div className="font-medium text-slate-900 mt-0.5">Asia/Kolkata (IST)</div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Date Display Format</div>
            <div className="font-mono-tabular font-medium text-slate-900 mt-0.5">DD-MM-YYYY</div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Supported Weight Units</div>
            <div className="font-medium text-slate-900 mt-0.5">KG & Ton (1 Ton = 1000 KG)</div>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div>
            <div className="text-slate-500">Active Firebase Project</div>
            <div className="font-mono-tabular font-semibold text-slate-900 mt-0.5">
              {firebaseConfig.projectId}
            </div>
          </div>
          <div>
            <div className="text-slate-500">Firestore Database ID</div>
            <div className="font-mono-tabular font-semibold text-slate-900 mt-0.5 truncate">
              {firebaseConfig.firestoreDatabaseId}
            </div>
          </div>
          <div>
            <div className="text-slate-500">Auth Domain</div>
            <div className="font-mono-tabular font-semibold text-slate-900 mt-0.5 truncate">
              {firebaseConfig.authDomain}
            </div>
          </div>
        </div>

        {isAdmin && (
          <form onSubmit={handleSaveAppSettings} className="pt-4 border-t border-slate-100 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Application / Company Title
                </label>
                <input
                  type="text"
                  required
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Global Default Weight Unit
                </label>
                <select
                  value={appDefaultUnit}
                  onChange={(e) => setAppDefaultUnit(e.target.value as WeightUnit)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="Ton">Ton</option>
                  <option value="KG">KG</option>
                </select>
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={allowOperatorMasterAdd}
                onChange={(e) => setAllowOperatorMasterAdd(e.target.checked)}
                className="rounded border-slate-300"
              />
              Allow active operators to add new toll plazas, suppliers, transporters, locations,
              and materials during entry
            </label>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingApp}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-900 hover:bg-blue-800 text-white text-xs sm:text-sm font-medium rounded-lg disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                {savingApp ? 'Saving...' : 'Save Application Defaults'}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Print Configuration (Dot Matrix & Paper Settings) */}
      <PrintConfiguration
        draftPrint={draftPrint}
        setDraftPrint={setDraftPrint}
        printConfig={printConfig}
        isAdmin={isAdmin}
        savingPrint={savingPrint}
        onSave={handleSavePrintConfig}
        onOpenTestPrint={() => setTestPrintOpen(true)}
        onOpenSamplePreview={() => setSamplePreviewOpen(true)}
      />

      {/* Data Export & Backup */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
        <div className="border-b border-slate-100 pb-3">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Data Backup & Export
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Download a complete snapshot of all active vehicle entries for offline archival.
            Automated scheduled Firestore exports require configuring the Cloud Function backup
            job in README.md on a Firebase Blaze project.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            disabled={entries.length === 0}
            onClick={() => exportEntriesToExcel(entries, 'ctc-full-backup.xlsx')}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-40"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
            Export Complete Excel Backup ({entries.length} records)
          </button>
          <button
            type="button"
            disabled={entries.length === 0}
            onClick={() => exportRowsToCSV(entriesToExportRows(entries), 'ctc-full-backup.csv')}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-40"
          >
            <Download className="w-4 h-4 text-blue-800" />
            Export Complete CSV Backup
          </button>
        </div>
      </div>

      <DotMatrixPrint
        open={testPrintOpen}
        mode="test"
        forcePreview={true}
        printConfig={{
          ...draftPrint,
          updatedBy: printConfig.updatedBy,
          updatedAt: printConfig.updatedAt,
        }}
        onClose={() => setTestPrintOpen(false)}
      />

      <DotMatrixPrint
        open={samplePreviewOpen}
        mode="entry"
        forcePreview={true}
        entry={entries[0] ?? SAMPLE_PREVIEW_ENTRY}
        printConfig={{
          ...draftPrint,
          updatedBy: printConfig.updatedBy,
          updatedAt: printConfig.updatedAt,
        }}
        onClose={() => setSamplePreviewOpen(false)}
      />
    </div>
  );
};
