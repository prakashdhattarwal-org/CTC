import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '@/src/firebase/firebaseConfig';
import { handleFirestoreError, OperationType } from '@/src/firebase/errorHandler';
import type { AppSettings, PrintConfig } from '@/src/types';
import { generateSafeId } from '@/src/utils/formatters';

export const DEFAULT_APP_SETTINGS: Omit<AppSettings, 'updatedBy' | 'updatedAt'> = {
  companyName: 'CTC Transport Management System',
  defaultWeightUnit: 'Ton',
  dateFormat: 'DD-MM-YYYY',
  currency: 'INR',
  timezone: 'Asia/Kolkata',
  allowOperatorMasterAdd: true,
};

export const DEFAULT_PRINT_CONFIG: Omit<PrintConfig, 'updatedBy' | 'updatedAt'> = {
  companyName: 'CTC TRANSPORT MANAGEMENT SYSTEM',
  branchName: '',
  headerText: '',
  subtitle: '',
  paperSize: 'continuous',
  paperWidthMm: 215,
  paperHeightMm: 140,
  charactersPerLine: 80,
  fontFamily: 'Courier New',
  fontSizePt: 10,
  characterSpacingPx: 0,
  lineSpacing: 1.25,
  leftMarginMm: 5,
  topMarginMm: 5,
  copies: 1,
  orientation: 'portrait',
  headerAlignment: 'center',
  footerAlignment: 'center',
  separatorStyle: 'dashed',
  autoCut: false,
  showPreviewBeforePrint: true,
  prePrintedForm: false,
};

function clampNumber(val: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(val)) return fallback;
  return Math.min(max, Math.max(min, val));
}

function sanitizeAlignment(val: string | undefined): 'left' | 'center' | 'right' {
  if (val === 'left' || val === 'right') return val;
  return 'center';
}

function sanitizeSeparator(val: string | undefined): 'dashed' | 'dotted' | 'equals' {
  if (val === 'dotted' || val === 'equals') return val;
  return 'dashed';
}

export function sanitizePrintConfig(
  cfg: Omit<PrintConfig, 'updatedBy' | 'updatedAt'>
): Omit<PrintConfig, 'updatedBy' | 'updatedAt'> {
  const companyClean = (cfg.companyName || '').trim().slice(0, 150) || DEFAULT_PRINT_CONFIG.companyName;
  return {
    companyName: companyClean,
    branchName: (cfg.branchName || '').trim().slice(0, 120),
    headerText: (cfg.headerText || '').trim().slice(0, 150),
    subtitle: (cfg.subtitle || '').trim().slice(0, 150),
    paperSize: cfg.paperSize,
    paperWidthMm: Math.round(clampNumber(cfg.paperWidthMm, 50, 500, 215)),
    paperHeightMm: Math.round(clampNumber(cfg.paperHeightMm, 50, 600, 140)),
    charactersPerLine: cfg.charactersPerLine === 132 ? 132 : 80,
    fontFamily: cfg.fontFamily,
    fontSizePt: Math.round(clampNumber(cfg.fontSizePt, 7, 18, 10) * 10) / 10,
    characterSpacingPx: Math.round(clampNumber(cfg.characterSpacingPx, 0, 4, 0) * 10) / 10,
    lineSpacing: Math.round(clampNumber(cfg.lineSpacing, 1.0, 2.5, 1.25) * 100) / 100,
    leftMarginMm: Math.round(clampNumber(cfg.leftMarginMm, 0, 50, 5) * 10) / 10,
    topMarginMm: Math.round(clampNumber(cfg.topMarginMm, 0, 50, 5) * 10) / 10,
    copies: Math.round(clampNumber(cfg.copies, 1, 5, 1)),
    orientation: cfg.orientation === 'landscape' ? 'landscape' : 'portrait',
    headerAlignment: sanitizeAlignment(cfg.headerAlignment),
    footerAlignment: sanitizeAlignment(cfg.footerAlignment),
    separatorStyle: sanitizeSeparator(cfg.separatorStyle),
    autoCut: Boolean(cfg.autoCut),
    showPreviewBeforePrint: Boolean(cfg.showPreviewBeforePrint),
    prePrintedForm: Boolean(cfg.prePrintedForm),
  };
}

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

export async function fetchPrintConfig(): Promise<PrintConfig> {
  try {
    const snap = await getDoc(doc(db, 'settings', 'print'));
    if (snap.exists()) {
      return {
        ...DEFAULT_PRINT_CONFIG,
        ...(snap.data() as Partial<PrintConfig>),
        updatedBy: (snap.data() as PrintConfig).updatedBy || 'system',
      };
    }
    return { ...DEFAULT_PRINT_CONFIG, updatedBy: 'system', updatedAt: null };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'settings/print');
  }
}

export async function savePrintConfig(
  config: Omit<PrintConfig, 'updatedBy' | 'updatedAt'>,
  actor: { uid: string; name: string }
): Promise<void> {
  const sanitized = sanitizePrintConfig(config);
  try {
    await setDoc(doc(db, 'settings', 'print'), {
      ...sanitized,
      updatedBy: actor.uid,
      updatedAt: serverTimestamp(),
    });

    const logId = generateSafeId('log');
    await setDoc(doc(db, 'activityLogs', logId), {
      id: logId,
      userId: actor.uid,
      userName: actor.name.slice(0, 120),
      action: 'PRINT_CONFIG_UPDATED',
      entityType: 'settings',
      recordId: 'print',
      details: `Updated dot matrix print config (${sanitized.companyName}, ${sanitized.paperSize}, ${sanitized.paperWidthMm}x${sanitized.paperHeightMm}mm, ${sanitized.charactersPerLine} cols, ${sanitized.copies} copies)`,
      changedFields: [
        'companyName',
        'branchName',
        'headerText',
        'subtitle',
        'paperSize',
        'paperWidthMm',
        'paperHeightMm',
        'charactersPerLine',
        'fontFamily',
        'fontSizePt',
        'characterSpacingPx',
        'lineSpacing',
        'leftMarginMm',
        'topMarginMm',
        'copies',
        'orientation',
        'headerAlignment',
        'footerAlignment',
        'separatorStyle',
        'autoCut',
        'showPreviewBeforePrint',
        'prePrintedForm',
      ],
      timestamp: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'settings/print');
  }
}
