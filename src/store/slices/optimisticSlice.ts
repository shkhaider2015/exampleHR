/**
 * Optimistic Update Ledger — Redux Slice
 *
 * Tracks pending mutations so the UI can:
 * 1. Overlay optimistic balance changes on server data
 * 2. Roll back cleanly if HCM rejects
 * 3. Detect mismatches during reconciliation
 *
 * This is the core of the "instant but honest" UX pattern.
 */

import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import type { OptimisticEntry, OptimisticStatus } from '@/types/domain';

interface OptimisticState {
  entries: OptimisticEntry[];
}

const initialState: OptimisticState = {
  entries: [],
};

const optimisticSlice = createSlice({
  name: 'optimistic',
  initialState,
  reducers: {
    /** Add a new optimistic entry when a mutation starts */
    addOptimisticEntry(state, action: PayloadAction<OptimisticEntry>) {
      state.entries.push(action.payload);
    },

    /** Update the status of an optimistic entry */
    updateOptimisticStatus(
      state,
      action: PayloadAction<{
        id: string;
        status: OptimisticStatus;
        rollbackReason?: string;
      }>
    ) {
      const entry = state.entries.find((e) => e.id === action.payload.id);
      if (entry) {
        entry.status = action.payload.status;
        if (action.payload.rollbackReason) {
          entry.rollbackReason = action.payload.rollbackReason;
        }
      }
    },

    /** Remove an optimistic entry (after confirmation or cleanup) */
    removeOptimisticEntry(state, action: PayloadAction<string>) {
      state.entries = state.entries.filter((e) => e.id !== action.payload);
    },

    /** Remove all confirmed entries older than the TTL */
    cleanupConfirmedEntries(state, action: PayloadAction<number>) {
      const cutoff = Date.now() - action.payload;
      state.entries = state.entries.filter(
        (e) =>
          e.status !== 'confirmed' ||
          new Date(e.createdAt).getTime() > cutoff
      );
    },

    /** Remove all rolled-back entries older than visibility window */
    cleanupRolledBackEntries(state, action: PayloadAction<number>) {
      const cutoff = Date.now() - action.payload;
      state.entries = state.entries.filter(
        (e) =>
          e.status !== 'rolled-back' ||
          new Date(e.createdAt).getTime() > cutoff
      );
    },

    /** Clear all optimistic entries (used during reset) */
    clearAllOptimistic(state) {
      state.entries = [];
    },
  },
});

export const {
  addOptimisticEntry,
  updateOptimisticStatus,
  removeOptimisticEntry,
  cleanupConfirmedEntries,
  cleanupRolledBackEntries,
  clearAllOptimistic,
} = optimisticSlice.actions;

// ─── Selectors ───────────────────────────────────────────────────────────────

export const selectAllOptimisticEntries = (state: { optimistic: OptimisticState }) =>
  state.optimistic.entries;

export const selectPendingEntries = (state: { optimistic: OptimisticState }) =>
  state.optimistic.entries.filter((e) => e.status === 'pending');

export const selectRolledBackEntries = (state: { optimistic: OptimisticState }) =>
  state.optimistic.entries.filter((e) => e.status === 'rolled-back');

/** Get the total optimistic delta for a specific balance cell */
export const selectOptimisticDelta = (
  state: { optimistic: OptimisticState },
  employeeId: string,
  locationId: string
) => {
  return state.optimistic.entries
    .filter(
      (e) =>
        e.employeeId === employeeId &&
        e.locationId === locationId &&
        e.status === 'pending'
    )
    .reduce((sum, e) => {
      if (e.type === 'submit-request') return sum - e.days;
      return sum;
    }, 0);
};

/** Check if there are any pending operations for a balance cell */
export const selectHasPendingOps = (
  state: { optimistic: OptimisticState },
  employeeId: string,
  locationId: string
) => {
  return state.optimistic.entries.some(
    (e) =>
      e.employeeId === employeeId &&
      e.locationId === locationId &&
      e.status === 'pending'
  );
};

export default optimisticSlice.reducer;
