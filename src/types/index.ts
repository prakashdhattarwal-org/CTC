import type { Timestamp } from 'firebase/firestore';

export type UserRole = 'admin' | 'operator';
export type AccountStatus = 'active' | 'inactive';
export type EntryStatus = 'active' | 'archived';
export type WeightUnit = 'KG' | 'Ton';

export interface UserProfile {
  uid: string;
  fullName: string;
  email: string;
  role: UserRole;
  status: AccountStatus;
  canEditEntries: boolean;
  defaultWeightUnit: WeightUnit;
  createdBy: string;
  createdByName: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
  lastLoginAt?: Timestamp | null;
}

export type MasterCategory =
  | 'tollPlazas'
  | 'suppliers'
  | 'transporters'
  | 'locations'
  | 'materials'
  | 'operators';

export interface MasterItem {
  id: string;
  name: string;
  normalizedName: string;
  code: string;
  status: AccountStatus;
  usageCount: number;
  linkedUserId: string;
  createdBy: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface VehicleEntry {
  id: string;
  tollPlazaId: string;
  tollPlazaName: string;
  rstNumber: string;
  normalizedRstNumber: string;
  vehicleNumber: string;
  normalizedVehicleNumber: string;
  supplierId: string;
  supplierName: string;
  transporterId: string;
  transporterName: string;
  locationId: string;
  locationName: string;
  materialId: string;
  materialName: string;
  grossWeight: number;
  tareWeight: number;
  netWeight: number;
  weightUnit: WeightUnit;
  grossWeightKg: number;
  tareWeightKg: number;
  netWeightKg: number;
  entryDate: string; // YYYY-MM-DD (Asia/Kolkata)
  entryTime: string; // HH:mm (Asia/Kolkata)
  entryTimestamp: number; // Epoch ms
  charge1: number;
  charge2: number;
  totalCharge: number;
  operatorId: string;
  operatorName: string;
  createdBy: string;
  createdByName: string;
  createdAt?: Timestamp | null;
  updatedBy: string;
  updatedByName: string;
  updatedAt?: Timestamp | null;
  status: EntryStatus;
}

export interface VehicleSummary {
  vehicleNumber: string;
  normalizedVehicleNumber: string;
  totalEntries: number;
  firstEntryDate: string;
  latestEntryDate: string;
  latestEntryTimestamp: number;
  totalGrossWeightKg: number;
  totalTareWeightKg: number;
  totalNetWeightKg: number;
  totalCharges: number;
  lastTollPlazaId: string;
  lastTollPlazaName: string;
  lastSupplierId: string;
  lastSupplierName: string;
  lastTransporterId: string;
  lastTransporterName: string;
  lastLocationId: string;
  lastLocationName: string;
  lastMaterialId: string;
  lastMaterialName: string;
  lastWeightUnit: WeightUnit;
  updatedAt?: Timestamp | null;
}

export interface RstRegistryEntry {
  normalizedRstNumber: string;
  rstNumber: string;
  entryId: string;
  vehicleNumber: string;
  status: EntryStatus;
  createdBy: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface ActivityLog {
  id: string;
  userId: string;
  userName: string;
  action: string;
  entityType: string;
  recordId: string;
  details: string;
  changedFields: string[];
  timestamp?: Timestamp | null;
}

export interface AppSettings {
  companyName: string;
  defaultWeightUnit: WeightUnit;
  dateFormat: string;
  currency: string;
  timezone: string;
  allowOperatorMasterAdd: boolean;
  updatedBy: string;
  updatedAt?: Timestamp | null;
}

export type PaperSizeOption = 'continuous' | 'a4' | 'a5' | 'custom';
export type MonospaceFontOption = 'Courier New' | 'Lucida Console' | 'Consolas' | 'monospace';
export type PageOrientation = 'portrait' | 'landscape';

export interface PrintConfig {
  paperSize: PaperSizeOption;
  paperWidthMm: number;
  paperHeightMm: number;
  charactersPerLine: 80 | 132;
  fontFamily: MonospaceFontOption;
  fontSizePt: number;
  lineSpacing: number;
  leftMarginMm: number;
  topMarginMm: number;
  copies: number;
  orientation: PageOrientation;
  autoCut: boolean;
  showPreviewBeforePrint: boolean;
  prePrintedForm: boolean;
  updatedBy: string;
  updatedAt?: Timestamp | null;
}

export interface VehicleEntryInput {
  tollPlazaId: string;
  tollPlazaName: string;
  rstNumber: string;
  vehicleNumber: string;
  supplierId: string;
  supplierName: string;
  transporterId: string;
  transporterName: string;
  locationId: string;
  locationName: string;
  materialId: string;
  materialName: string;
  grossWeight: number;
  tareWeight: number;
  weightUnit: WeightUnit;
  entryDate: string; // YYYY-MM-DD
  entryTime: string; // HH:mm
  charge1: number;
  charge2: number;
  operatorId: string;
  operatorName: string;
}

export type ReportType =
  | 'daily'
  | 'weekly'
  | 'monthly'
  | 'vehicle'
  | 'supplier'
  | 'transporter'
  | 'location'
  | 'material'
  | 'operator'
  | 'grossWeight'
  | 'netWeight'
  | 'transportCharges'
  | 'tollPlaza';
