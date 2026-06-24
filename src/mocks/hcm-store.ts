/**
 * In-memory Mock HCM Data Store.
 *
 * Simulates a real Human Capital Management system's data layer.
 * This store is shared across all route handlers via module-level state.
 *
 * In production HCM systems like Workday/SAP, data lives in their database.
 * Here we use a simple in-memory Map that persists across requests within
 * a single server process.
 *
 * IMPORTANT: This store intentionally supports simulated failure modes:
 * - Silent failures (200 OK but no mutation applied)
 * - Anniversary bonuses (external balance mutations)
 * - Random intermittent errors
 * - Configurable network delays
 */

import { v4 as uuidv4 } from 'uuid';
import type {
  Balance,
  TimeOffRequest,
  RequestStatus,
  BalanceKey,
} from '@/types/domain';
import { makeBalanceKey } from '@/types/domain';
import {
  MOCK_EMPLOYEES,
  MOCK_LOCATIONS,
  MOCK_MANAGER,
} from '@/lib/constants';

// ─── Store State ─────────────────────────────────────────────────────────────

interface MockHCMState {
  balances: Map<BalanceKey, Balance>;
  requests: Map<string, TimeOffRequest>;
  /** Request IDs that silently failed (200 OK returned but no mutation) */
  silentFailureIds: Set<string>;
  /** Track version per balance for conflict detection */
  versionCounter: number;
}

// Module-level singleton — persists across route handler invocations
let store: MockHCMState | null = null;

function createInitialState(): MockHCMState {
  const balances = new Map<BalanceKey, Balance>();
  const now = new Date().toISOString();

  // Create initial balances: each employee has balances at 2 locations
  const assignments: Array<{ empIdx: number; locIdx: number; total: number; used: number }> = [
    { empIdx: 0, locIdx: 0, total: 20, used: 5 },   // Alice @ NYC
    { empIdx: 0, locIdx: 1, total: 15, used: 3 },   // Alice @ SF
    { empIdx: 1, locIdx: 0, total: 18, used: 8 },   // Bob @ NYC
    { empIdx: 1, locIdx: 2, total: 12, used: 2 },   // Bob @ London
    { empIdx: 2, locIdx: 1, total: 22, used: 10 },  // Carol @ SF
    { empIdx: 2, locIdx: 2, total: 16, used: 4 },   // Carol @ London
  ];

  let versionCounter = 0;

  for (const a of assignments) {
    const emp = MOCK_EMPLOYEES[a.empIdx];
    const loc = MOCK_LOCATIONS[a.locIdx];
    const key = makeBalanceKey(emp.id, loc.id);
    versionCounter++;

    balances.set(key, {
      employeeId: emp.id,
      locationId: loc.id,
      locationName: loc.name,
      employeeName: emp.name,
      totalDays: a.total,
      usedDays: a.used,
      pendingDays: 0,
      availableDays: a.total - a.used,
      lastSyncedAt: now,
      version: versionCounter,
    });
  }

  return {
    balances,
    requests: new Map(),
    silentFailureIds: new Set(),
    versionCounter,
  };
}

// ─── Public API ──────────────────────────────────────────────────────────────

export function getStore(): MockHCMState {
  if (!store) {
    store = createInitialState();
  }
  return store;
}

export function resetStore(): void {
  store = createInitialState();
}

// ─── Balance Operations ──────────────────────────────────────────────────────

export function getAllBalances(employeeId?: string): Balance[] {
  const s = getStore();
  const all = Array.from(s.balances.values());
  if (employeeId) {
    return all.filter((b) => b.employeeId === employeeId);
  }
  return all;
}

export function getBalance(employeeId: string, locationId: string): Balance | undefined {
  const s = getStore();
  return s.balances.get(makeBalanceKey(employeeId, locationId));
}

export function updateBalance(
  employeeId: string,
  locationId: string,
  update: Partial<Pick<Balance, 'totalDays' | 'usedDays' | 'pendingDays'>>
): Balance | undefined {
  const s = getStore();
  const key = makeBalanceKey(employeeId, locationId);
  const balance = s.balances.get(key);

  if (!balance) return undefined;

  s.versionCounter++;
  const updated: Balance = {
    ...balance,
    ...update,
    availableDays:
      (update.totalDays ?? balance.totalDays) -
      (update.usedDays ?? balance.usedDays) -
      (update.pendingDays ?? balance.pendingDays),
    lastSyncedAt: new Date().toISOString(),
    version: s.versionCounter,
  };

  s.balances.set(key, updated);
  return updated;
}

// ─── Request Operations ──────────────────────────────────────────────────────

export function getAllRequests(employeeId?: string): TimeOffRequest[] {
  const s = getStore();
  const all = Array.from(s.requests.values());
  if (employeeId) {
    return all.filter((r) => r.employeeId === employeeId);
  }
  return all;
}

export function getPendingRequests(managerId?: string): TimeOffRequest[] {
  const s = getStore();
  const pending = Array.from(s.requests.values()).filter(
    (r) => r.status === 'pending'
  );
  if (managerId) {
    // Filter to only requests from managed employees
    const managed: readonly string[] = MOCK_MANAGER.managedEmployeeIds;
    return pending.filter((r) => managed.includes(r.employeeId));
  }
  return pending;
}

export function getRequest(requestId: string): TimeOffRequest | undefined {
  const s = getStore();
  return s.requests.get(requestId);
}

export function createRequest(
  payload: {
    employeeId: string;
    locationId: string;
    startDate: string;
    endDate: string;
    days: number;
    reason: string;
  },
  isSilentFailure: boolean = false
): { request: TimeOffRequest; error?: string } {
  const s = getStore();
  const balance = getBalance(payload.employeeId, payload.locationId);

  if (!balance) {
    return {
      request: null!,
      error: 'Invalid employee/location combination',
    };
  }

  if (balance.availableDays < payload.days) {
    return {
      request: null!,
      error: `Insufficient balance. Available: ${balance.availableDays} days, Requested: ${payload.days} days`,
    };
  }

  const now = new Date().toISOString();
  const emp = MOCK_EMPLOYEES.find((e) => e.id === payload.employeeId);
  const loc = MOCK_LOCATIONS.find((l) => l.id === payload.locationId);

  const request: TimeOffRequest = {
    id: uuidv4(),
    employeeId: payload.employeeId,
    employeeName: emp?.name ?? 'Unknown',
    locationId: payload.locationId,
    locationName: loc?.name ?? 'Unknown',
    startDate: payload.startDate,
    endDate: payload.endDate,
    days: payload.days,
    reason: payload.reason,
    status: 'pending',
    createdAt: now,
    updatedAt: now,
  };

  s.requests.set(request.id, request);

  if (isSilentFailure) {
    // Silently fail: request is created but balance is NOT deducted
    s.silentFailureIds.add(request.id);
  } else {
    // Normal case: deduct from balance
    updateBalance(payload.employeeId, payload.locationId, {
      pendingDays: balance.pendingDays + payload.days,
    });
  }

  return { request };
}

export function setRequestStatus(
  requestId: string,
  status: RequestStatus,
  reviewedBy?: string,
  reviewNote?: string
): TimeOffRequest | undefined {
  const s = getStore();
  const request = s.requests.get(requestId);
  if (!request) return undefined;

  const now = new Date().toISOString();
  const updated: TimeOffRequest = {
    ...request,
    status,
    updatedAt: now,
    reviewedBy,
    reviewedAt: now,
    reviewNote,
  };

  s.requests.set(requestId, updated);

  // Update balance based on status change
  const balance = getBalance(request.employeeId, request.locationId);
  if (balance) {
    if (status === 'approved') {
      updateBalance(request.employeeId, request.locationId, {
        usedDays: balance.usedDays + request.days,
        pendingDays: Math.max(0, balance.pendingDays - request.days),
      });
    } else if (status === 'denied' || status === 'cancelled') {
      // Only restore pending if this wasn't a silent failure
      if (!s.silentFailureIds.has(requestId)) {
        updateBalance(request.employeeId, request.locationId, {
          pendingDays: Math.max(0, balance.pendingDays - request.days),
        });
      }
    }
  }

  return updated;
}

// ─── Simulation Helpers ──────────────────────────────────────────────────────

/** Simulate an anniversary bonus: adds days to an employee's balance */
export function applyAnniversaryBonus(
  employeeId: string,
  locationId: string,
  bonusDays: number = 3
): Balance | undefined {
  const balance = getBalance(employeeId, locationId);
  if (!balance) return undefined;

  return updateBalance(employeeId, locationId, {
    totalDays: balance.totalDays + bonusDays,
  });
}

/** Check if a request was a silent failure */
export function isSilentFailure(requestId: string): boolean {
  return getStore().silentFailureIds.has(requestId);
}

/** Simulate random network delay */
export function randomDelay(minMs: number = 100, maxMs: number = 1500): Promise<void> {
  const delay = Math.floor(Math.random() * (maxMs - minMs)) + minMs;
  return new Promise((resolve) => setTimeout(resolve, delay));
}

/** 10% chance of random server error */
export function shouldSimulateError(): boolean {
  return Math.random() < 0.1;
}
