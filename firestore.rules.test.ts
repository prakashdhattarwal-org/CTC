/**
 * Security Rules Specification Verification Suite for CTC Transport Management System.
 * Verifies all 12 Dirty Dozen adversarial payloads against Firestore Security Rules
 * using @firebase/rules-unit-testing when running against the Firebase Emulator.
 */

export interface DirtyDozenScenario {
  id: number;
  name: string;
  collectionPath: string;
  operation: 'create' | 'update' | 'delete' | 'get' | 'list';
  expectedOutcome: 'PERMISSION_DENIED';
  payload: Record<string, unknown>;
}

export const DIRTY_DOZEN_SCENARIOS: DirtyDozenScenario[] = [
  {
    id: 1,
    name: 'Privilege escalation on user creation',
    collectionPath: 'users/attacker_uid',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: {
      uid: 'attacker_uid',
      fullName: 'Attacker',
      email: 'attacker@example.com',
      role: 'admin',
      status: 'active',
      canEditEntries: true,
      defaultWeightUnit: 'Ton',
    },
  },
  {
    id: 2,
    name: 'Self role or edit-permission escalation on update',
    collectionPath: 'users/operator_uid',
    operation: 'update',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { role: 'admin', canEditEntries: true },
  },
  {
    id: 3,
    name: 'Unverified email write blocked',
    collectionPath: 'vehicleEntries/entry_unverified',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { id: 'entry_unverified', rstNumber: 'RST999' },
  },
  {
    id: 4,
    name: 'Shadow ghost field injection',
    collectionPath: 'vehicleEntries/entry_shadow',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { id: 'entry_shadow', isBypassed: true },
  },
  {
    id: 5,
    name: 'Orphaned vehicle entry without atomic rstRegistry lock',
    collectionPath: 'vehicleEntries/entry_no_rst_lock',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { id: 'entry_no_rst_lock', normalizedRstNumber: 'RST500' },
  },
  {
    id: 6,
    name: 'Identity spoofing on entry creation',
    collectionPath: 'vehicleEntries/entry_spoof',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { id: 'entry_spoof', createdBy: 'someone_else_uid' },
  },
  {
    id: 7,
    name: 'Tare weight exceeding gross weight',
    collectionPath: 'vehicleEntries/entry_bad_weight',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { grossWeight: 20, tareWeight: 35, netWeight: -15 },
  },
  {
    id: 8,
    name: 'Client-forged createdAt timestamp',
    collectionPath: 'vehicleEntries/entry_backdate',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { createdAt: '2020-01-01T00:00:00Z' },
  },
  {
    id: 9,
    name: 'Cross-user PII scraping on /users',
    collectionPath: 'users/other_operator_uid',
    operation: 'get',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: {},
  },
  {
    id: 10,
    name: 'Operator attempting permanent delete',
    collectionPath: 'vehicleEntries/entry_001',
    operation: 'delete',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: {},
  },
  {
    id: 11,
    name: 'Activity log modification attempt',
    collectionPath: 'activityLogs/log_001',
    operation: 'update',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { action: 'TAMPERED' },
  },
  {
    id: 12,
    name: 'Oversized document ID poisoning',
    collectionPath: `vehicleEntries/${'A'.repeat(140)}`,
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { id: 'A'.repeat(140) },
  },
];
