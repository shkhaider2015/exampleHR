/**
 * Application-wide constants for the ExampleHR Time-Off system.
 *
 * All cache times, retry configuration, and API settings are centralized here
 * to make the data-fetching strategy easy to audit and tune.
 */

// ─── Cache Configuration ─────────────────────────────────────────────────────
// All times in milliseconds

/** Batch balances: expensive HCM call, cache aggressively */
export const CACHE_TIMES = {
  batchBalances: {
    staleTime: 30_000,    // 30s — considered fresh for 30s
    gcTime: 300_000,      // 5min — garbage collect after 5min unused
    refetchInterval: 60_000, // 60s — background refetch for reconciliation
  },
  singleBalance: {
    staleTime: 10_000,    // 10s — real-time reads should be fresher
    gcTime: 120_000,      // 2min
    refetchInterval: false as const, // no auto-refetch; fetched on demand
  },
  requestsList: {
    staleTime: 15_000,    // 15s
    gcTime: 300_000,      // 5min
    refetchInterval: 30_000, // 30s
  },
  singleRequest: {
    staleTime: 5_000,     // 5s — detail views need fresher data
    gcTime: 120_000,      // 2min
    refetchInterval: false as const,
  },
} as const;

// ─── Retry Configuration ─────────────────────────────────────────────────────

export const RETRY_CONFIG = {
  maxRetries: 3,
  initialDelayMs: 1_000,
  maxDelayMs: 10_000,
  backoffMultiplier: 2,
} as const;

// ─── API Configuration ───────────────────────────────────────────────────────

export const API_CONFIG = {
  baseUrl: '/api/hcm',
  timeoutMs: 8_000,
} as const;

// ─── Reconciliation ──────────────────────────────────────────────────────────

export const RECONCILIATION_CONFIG = {
  /** How often to run full reconciliation (ms) */
  intervalMs: 60_000,
  /** How long to keep confirmed optimistic entries before cleanup (ms) */
  confirmedEntryTtlMs: 120_000,
  /** How long to keep rolled-back entries visible (ms) */
  rolledBackVisibilityMs: 30_000,
} as const;

// ─── Optimistic Update ───────────────────────────────────────────────────────

export const OPTIMISTIC_CONFIG = {
  /** Max time to wait for HCM confirmation before showing warning (ms) */
  pendingWarningThresholdMs: 10_000,
} as const;

// ─── Toast Configuration ─────────────────────────────────────────────────────

export const TOAST_CONFIG = {
  defaultDurationMs: 5_000,
  errorDurationMs: 8_000,
  reconciliationDurationMs: 10_000,
} as const;

// ─── TanStack Query Keys ─────────────────────────────────────────────────────
// Centralized query key factory for consistency and easy invalidation

export const queryKeys = {
  balances: {
    all: ['balances'] as const,
    batch: (employeeId?: string) =>
      employeeId
        ? ['balances', 'batch', employeeId] as const
        : ['balances', 'batch'] as const,
    single: (employeeId: string, locationId: string) =>
      ['balances', 'single', employeeId, locationId] as const,
  },
  requests: {
    all: ['requests'] as const,
    list: (employeeId?: string) =>
      employeeId
        ? ['requests', 'list', employeeId] as const
        : ['requests', 'list'] as const,
    single: (requestId: string) =>
      ['requests', 'single', requestId] as const,
    pending: (managerId?: string) =>
      managerId
        ? ['requests', 'pending', managerId] as const
        : ['requests', 'pending'] as const,
  },
} as const;

// ─── Mock Data Identifiers ───────────────────────────────────────────────────

export const MOCK_EMPLOYEES = [
  { id: 'emp-001', name: 'Alice Johnson' },
  { id: 'emp-002', name: 'Bob Smith' },
  { id: 'emp-003', name: 'Carol Williams' },
] as const;

export const MOCK_MANAGER = {
  id: 'mgr-001',
  name: 'Diana Martinez',
  managedEmployeeIds: ['emp-001', 'emp-002', 'emp-003'],
} as const;

export const MOCK_LOCATIONS = [
  { id: 'loc-nyc', name: 'New York' },
  { id: 'loc-sf', name: 'San Francisco' },
  { id: 'loc-lon', name: 'London' },
] as const;
