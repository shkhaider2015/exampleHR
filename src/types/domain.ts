/**
 * Core domain types for the ExampleHR Time-Off system.
 *
 * These types model the data owned by the HCM (Human Capital Management) system.
 * ExampleHR presents and manipulates this data but does not own it.
 */

// ─── Balance Types ────────────────────────────────────────────────────────────

/** A time-off balance for a specific employee at a specific location. */
export interface Balance {
  employeeId: string;
  locationId: string;
  locationName: string;
  employeeName: string;
  totalDays: number;
  usedDays: number;
  pendingDays: number;
  availableDays: number;
  /** ISO 8601 timestamp of when this balance was last confirmed by HCM */
  lastSyncedAt: string;
  /** Monotonically increasing version from HCM for conflict detection */
  version: number;
}

/** Composite key for a balance record */
export type BalanceKey = `${string}:${string}`; // employeeId:locationId

export function makeBalanceKey(employeeId: string, locationId: string): BalanceKey {
  return `${employeeId}:${locationId}`;
}

// ─── Time-Off Request Types ──────────────────────────────────────────────────

export type RequestStatus =
  | 'pending'
  | 'approved'
  | 'denied'
  | 'cancelled';

export interface TimeOffRequest {
  id: string;
  employeeId: string;
  employeeName: string;
  locationId: string;
  locationName: string;
  startDate: string; // ISO 8601 date
  endDate: string;   // ISO 8601 date
  days: number;
  reason: string;
  status: RequestStatus;
  createdAt: string;  // ISO 8601 timestamp
  updatedAt: string;  // ISO 8601 timestamp
  /** ID of the manager who approved/denied, if applicable */
  reviewedBy?: string;
  reviewedAt?: string;
  reviewNote?: string;
}

// ─── Optimistic Update Types ─────────────────────────────────────────────────

export type OptimisticStatus =
  | 'pending'      // mutation in-flight
  | 'confirmed'    // HCM confirmed success
  | 'rolled-back'  // HCM rejected, rollback applied
  | 'mismatched';  // reconciliation detected discrepancy

export type OptimisticMutationType =
  | 'submit-request'
  | 'approve-request'
  | 'deny-request';

export interface OptimisticEntry {
  /** Unique ID for this optimistic operation */
  id: string;
  type: OptimisticMutationType;
  status: OptimisticStatus;
  /** The request ID being operated on */
  requestId: string;
  employeeId: string;
  locationId: string;
  /** Number of days affected (for balance overlay calculation) */
  days: number;
  /** Timestamp when the optimistic update was applied */
  createdAt: string;
  /** Error message if rolled back */
  rollbackReason?: string;
  /** Previous balance before optimistic update (for rollback) */
  previousBalance?: number;
}

// ─── Reconciliation Types ────────────────────────────────────────────────────

export type ReconciliationAlertType =
  | 'balance-changed'     // external change detected
  | 'optimistic-mismatch' // optimistic update doesn't match HCM
  | 'silent-failure';     // HCM returned success but data unchanged

export interface ReconciliationAlert {
  id: string;
  type: ReconciliationAlertType;
  employeeId: string;
  locationId: string;
  message: string;
  previousValue: number;
  currentValue: number;
  detectedAt: string;
  dismissed: boolean;
}

// ─── UI Types ────────────────────────────────────────────────────────────────

export type UserRole = 'employee' | 'manager';

export interface UserSession {
  userId: string;
  name: string;
  role: UserRole;
  /** Employee IDs this user manages (only for managers) */
  managedEmployeeIds?: string[];
}

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface Toast {
  id: string;
  type: ToastType;
  title: string;
  message: string;
  /** Auto-dismiss after this many ms. null = manual dismiss only */
  duration: number | null;
  createdAt: string;
}

// ─── API Types ───────────────────────────────────────────────────────────────

export interface ApiError {
  code: string;
  message: string;
  details?: Record<string, unknown>;
}

export interface SubmitRequestPayload {
  employeeId: string;
  locationId: string;
  startDate: string;
  endDate: string;
  days: number;
  reason: string;
}

export interface ApproveRequestPayload {
  reviewedBy: string;
  reviewNote?: string;
}

export interface RejectRequestPayload {
  reviewedBy: string;
  reviewNote: string;
}

/** Batch balance response from HCM */
export interface BatchBalanceResponse {
  balances: Balance[];
  syncTimestamp: string;
}

/** Single balance response from HCM */
export interface SingleBalanceResponse {
  balance: Balance;
  syncTimestamp: string;
}
