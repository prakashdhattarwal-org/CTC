import React, { useState } from 'react';
import {
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword,
} from 'firebase/auth';
import { Download, FileSpreadsheet, KeyRound, Printer, Save, ShieldCheck, Sliders } from 'lucide-react';
import { auth, firebaseConfig } from '@/src/firebase/firebaseConfig';
import { useAuth } from '@/src/context/AuthContext';
import { useData } from '@/src/context/DataContext';
import { DotMatrixPrint } from '@/src/components/DotMatrixPrint';
import { saveAppSettings, savePrintConfig } from '@/src/services/settingsService';
import { updateOwnUserPreferences } from '@/src/services/userService';
import type {
  MonospaceFontOption,
  PageOrientation,
  PaperSizeOption,
  PrintConfig,
  WeightUnit,
} from '@/src/types';
import {
  entriesToExportRows,
  exportEntriesToExcel,
  exportRowsToCSV,
} from '@/src/utils/formatters';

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
  const [draftPrint, setDraftPrint] = useState<Omit<PrintConfig, 'updatedBy' | 'updatedAt'>>({
    paperSize: printConfig.paperSize,
    paperWidthMm: printConfig.paperWidthMm,
    paperHeightMm: printConfig.paperHeightMm,
    charactersPerLine: printConfig.charactersPerLine,
    fontFamily: printConfig.fontFamily,
    fontSizePt: printConfig.fontSizePt,
    lineSpacing: printConfig.lineSpacing,
    leftMarginMm: printConfig.leftMarginMm,
    topMarginMm: printConfig.topMarginMm,
    copies: printConfig.copies,
    orientation: printConfig.orientation,
    autoCut: printConfig.autoCut,
    showPreviewBeforePrint: printConfig.showPreviewBeforePrint,
    prePrintedForm: printConfig.prePrintedForm,
  });
  const [savingPrint, setSavingPrint] = useState(false);
  const [testPrintOpen, setTestPrintOpen] = useState(false);

  React.useEffect(() => {
    setDraftPrint({
      paperSize: printConfig.paperSize,
      paperWidthMm: printConfig.paperWidthMm,
      paperHeightMm: printConfig.paperHeightMm,
      charactersPerLine: printConfig.charactersPerLine,
      fontFamily: printConfig.fontFamily,
      fontSizePt: printConfig.fontSizePt,
      lineSpacing: printConfig.lineSpacing,
      leftMarginMm: printConfig.leftMarginMm,
      topMarginMm: printConfig.topMarginMm,
      copies: printConfig.copies,
      orientation: printConfig.orientation,
      autoCut: printConfig.autoCut,
      showPreviewBeforePrint: printConfig.showPreviewBeforePrint,
      prePrintedForm: printConfig.prePrintedForm,
    });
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

  const handlePaperPresetChange = (size: PaperSizeOption) => {
    if (size === 'a4') {
      setDraftPrint((p) => ({ ...p, paperSize: size, paperWidthMm: 210, paperHeightMm: 297 }));
    } else if (size === 'a5') {
      setDraftPrint((p) => ({ ...p, paperSize: size, paperWidthMm: 148, paperHeightMm: 210 }));
    } else if (size === 'continuous') {
      setDraftPrint((p) => ({ ...p, paperSize: size, paperWidthMm: 210, paperHeightMm: 140 }));
    } else {
      setDraftPrint((p) => ({ ...p, paperSize: size }));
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
      <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5">
        <div className="border-b border-slate-100 pb-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 flex items-center gap-2">
              <Sliders className="w-4 h-4 text-blue-900" />
              Print Configuration
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Configure dot matrix continuous stationery, fixed-width margins, copies, and test alignment.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setTestPrintOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg whitespace-nowrap self-start sm:self-auto"
          >
            <Printer className="w-3.5 h-3.5" />
            Print Test Page
          </button>
        </div>

        {!isAdmin ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
            <div>
              <div className="text-slate-500">Paper Size</div>
              <div className="font-medium text-slate-900 mt-0.5 uppercase">
                {printConfig.paperSize} ({printConfig.paperWidthMm} x {printConfig.paperHeightMm} mm)
              </div>
            </div>
            <div>
              <div className="text-slate-500">Line Width & Font</div>
              <div className="font-medium text-slate-900 mt-0.5">
                {printConfig.charactersPerLine} cols · {printConfig.fontFamily} {printConfig.fontSizePt}pt
              </div>
            </div>
            <div>
              <div className="text-slate-500">Margins & Spacing</div>
              <div className="font-medium text-slate-900 mt-0.5">
                L {printConfig.leftMarginMm}mm / T {printConfig.topMarginMm}mm · Line {printConfig.lineSpacing}
              </div>
            </div>
            <div>
              <div className="text-slate-500">Copies & Preview</div>
              <div className="font-medium text-slate-900 mt-0.5">
                {printConfig.copies} {printConfig.copies === 1 ? 'copy' : 'copies'} · Preview {printConfig.showPreviewBeforePrint ? 'On' : 'Direct'}
              </div>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSavePrintConfig} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Paper Size
                </label>
                <select
                  value={draftPrint.paperSize}
                  onChange={(e) => handlePaperPresetChange(e.target.value as PaperSizeOption)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="continuous">Continuous Stationery</option>
                  <option value="a4">A4 (210 x 297 mm)</option>
                  <option value="a5">A5 (148 x 210 mm)</option>
                  <option value="custom">Custom Dimensions</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Paper Width (mm)
                </label>
                <input
                  type="number"
                  min={50}
                  max={500}
                  step={1}
                  value={draftPrint.paperWidthMm}
                  onChange={(e) =>
                    setDraftPrint((p) => ({
                      ...p,
                      paperWidthMm: Number(e.target.value) || 210,
                    }))
                  }
                  className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Paper Height (mm)
                </label>
                <input
                  type="number"
                  min={50}
                  max={600}
                  step={1}
                  value={draftPrint.paperHeightMm}
                  onChange={(e) =>
                    setDraftPrint((p) => ({
                      ...p,
                      paperHeightMm: Number(e.target.value) || 140,
                    }))
                  }
                  className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Characters Per Line
                </label>
                <select
                  value={draftPrint.charactersPerLine}
                  onChange={(e) =>
                    setDraftPrint((p) => ({
                      ...p,
                      charactersPerLine: Number(e.target.value) === 132 ? 132 : 80,
                    }))
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value={80}>80 Columns (Standard)</option>
                  <option value={132}>132 Columns (Wide / Condensed)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Monospace Font
                </label>
                <select
                  value={draftPrint.fontFamily}
                  onChange={(e) =>
                    setDraftPrint((p) => ({
                      ...p,
                      fontFamily: e.target.value as MonospaceFontOption,
                    }))
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="Courier New">Courier New (Monospace)</option>
                  <option value="Lucida Console">Lucida Console</option>
                  <option value="Consolas">Consolas</option>
                  <option value="monospace">System Monospace</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Font Size (pt)
                </label>
                <input
                  type="number"
                  min={7}
                  max={18}
                  step={0.5}
                  value={draftPrint.fontSizePt}
                  onChange={(e) =>
                    setDraftPrint((p) => ({
                      ...p,
                      fontSizePt: Number(e.target.value) || 10,
                    }))
                  }
                  className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Line Spacing
                </label>
                <input
                  type="number"
                  min={1.0}
                  max={2.5}
                  step={0.05}
                  value={draftPrint.lineSpacing}
                  onChange={(e) =>
                    setDraftPrint((p) => ({
                      ...p,
                      lineSpacing: Number(e.target.value) || 1.2,
                    }))
                  }
                  className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Page Orientation
                </label>
                <select
                  value={draftPrint.orientation}
                  onChange={(e) =>
                    setDraftPrint((p) => ({
                      ...p,
                      orientation: e.target.value as PageOrientation,
                    }))
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="portrait">Portrait</option>
                  <option value="landscape">Landscape</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Left Margin (mm)
                </label>
                <input
                  type="number"
                  min={0}
                  max={50}
                  step={0.5}
                  value={draftPrint.leftMarginMm}
                  onChange={(e) =>
                    setDraftPrint((p) => ({
                      ...p,
                      leftMarginMm: Number(e.target.value) || 0,
                    }))
                  }
                  className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Top Margin (mm)
                </label>
                <input
                  type="number"
                  min={0}
                  max={50}
                  step={0.5}
                  value={draftPrint.topMarginMm}
                  onChange={(e) =>
                    setDraftPrint((p) => ({
                      ...p,
                      topMarginMm: Number(e.target.value) || 0,
                    }))
                  }
                  className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Number of Copies (1–5)
                </label>
                <input
                  type="number"
                  min={1}
                  max={5}
                  step={1}
                  value={draftPrint.copies}
                  onChange={(e) =>
                    setDraftPrint((p) => ({
                      ...p,
                      copies: Number(e.target.value) || 1,
                    }))
                  }
                  className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draftPrint.showPreviewBeforePrint}
                  onChange={(e) =>
                    setDraftPrint((p) => ({ ...p, showPreviewBeforePrint: e.target.checked }))
                  }
                  className="rounded border-slate-300"
                />
                Show Print Preview before printing
              </label>

              <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draftPrint.prePrintedForm}
                  onChange={(e) =>
                    setDraftPrint((p) => ({ ...p, prePrintedForm: e.target.checked }))
                  }
                  className="rounded border-slate-300"
                />
                Pre-printed stationery mode (omit borders)
              </label>

              <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draftPrint.autoCut}
                  onChange={(e) =>
                    setDraftPrint((p) => ({ ...p, autoCut: e.target.checked }))
                  }
                  className="rounded border-slate-300"
                />
                Auto-cut (compatible printers only)
              </label>
            </div>

            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-600 space-y-1.5">
              <div className="font-semibold text-slate-800">
                Dot Matrix Printer Setup & Browser Limitations (Epson LX / LQ & Tractor-Feed)
              </div>
              <p>
                Browser printing controls paper size, monochrome monospace layout, and CSS margins via your operating system print dialog. Direct hardware ESC/P commands, tractor-feed tension, and automatic paper cutting cannot be triggered directly from a browser and must be enabled in your printer driver preferences:
              </p>
              <ul className="list-disc pl-4 space-y-0.5 text-slate-600">
                <li>
                  In Windows/macOS Printers & Scanners → Printing Preferences, define a Custom Paper Form matching your stationery (e.g. 210mm x 140mm or 9.5&quot; x 5.5&quot;) and select Tractor / Continuous Feed.
                </li>
                <li>
                  In the browser print dialog, set Margins to <strong>None</strong> or <strong>Minimum</strong> so the Left/Top margin values above control exact needle alignment, and uncheck &quot;Headers and footers&quot;.
                </li>
                <li>
                  Use <strong>Print Test Page</strong> above after adjusting Left/Top margins and Line Spacing to verify boundary alignment on physical paper.
                </li>
              </ul>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setTestPrintOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
              >
                <Printer className="w-4 h-4" />
                Preview & Print Test Page
              </button>
              <button
                type="submit"
                disabled={savingPrint}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-900 hover:bg-blue-800 text-white text-xs sm:text-sm font-medium rounded-lg disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                {savingPrint ? 'Saving...' : 'Save Print Configuration'}
              </button>
            </div>
          </form>
        )}
      </div>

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
        printConfig={{
          ...draftPrint,
          updatedBy: printConfig.updatedBy,
          updatedAt: printConfig.updatedAt,
        }}
        onClose={() => setTestPrintOpen(false)}
      />
    </div>
  );
};
