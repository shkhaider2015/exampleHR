/**
 * useReconciliation — Background Reconciliation Engine Hook
 *
 * Runs periodic reconciliation between TanStack Query cache and HCM:
 * 1. Fetches fresh batch balances from HCM
 * 2. Compares with cached values
 * 3. Detects external changes and optimistic mismatches
 * 4. Surfaces alerts to the user via Redux
 *
 * This is the "honesty layer" — it ensures the UI stays truthful
 * even when the HCM mutates data behind our back.
 */

import { useEffect, useCallback, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { v4 as uuidv4 } from 'uuid';
import { fetchBatchBalances } from '@/services/api/balances';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import {
  selectAllOptimisticEntries,
  cleanupConfirmedEntries,
  cleanupRolledBackEntries,
  updateOptimisticStatus,
} from '@/store/slices/optimisticSlice';
import { addReconciliationAlert, addToast } from '@/store/slices/uiSlice';
import {
  queryKeys,
  RECONCILIATION_CONFIG,
  TOAST_CONFIG,
} from '@/lib/constants';
import type { Balance, BatchBalanceResponse } from '@/types/domain';
import { makeBalanceKey } from '@/types/domain';

export function useReconciliation(employeeId: string, enabled: boolean = true) {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();
  const optimisticEntries = useAppSelector(selectAllOptimisticEntries);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  const reconcile = useCallback(async () => {
    if (!employeeId) return;

    try {
      // 1. Fetch fresh data directly (not through TQ to avoid cache interference)
      const freshData = await fetchBatchBalances(employeeId);

      // 2. Get current cached data
      const cachedData = queryClient.getQueryData<BatchBalanceResponse>(
        queryKeys.balances.batch(employeeId)
      );

      if (!cachedData) {
        // No cache — just update
        queryClient.setQueryData(
          queryKeys.balances.batch(employeeId),
          freshData
        );
        return;
      }

      // 3. Compare each balance
      const freshMap = new Map<string, Balance>();
      freshData.balances.forEach((b) => {
        freshMap.set(makeBalanceKey(b.employeeId, b.locationId), b);
      });

      const cachedMap = new Map<string, Balance>();
      cachedData.balances.forEach((b) => {
        cachedMap.set(makeBalanceKey(b.employeeId, b.locationId), b);
      });

      for (const [key, freshBalance] of freshMap) {
        const cachedBalance = cachedMap.get(key);
        if (!cachedBalance) continue;

        // Check if there are pending optimistic ops for this cell
        const pendingOps = optimisticEntries.filter(
          (e) =>
            e.employeeId === freshBalance.employeeId &&
            e.locationId === freshBalance.locationId &&
            e.status === 'pending'
        );

        if (pendingOps.length > 0) {
          // Calculate expected balance accounting for optimistic deltas
          const optimisticDelta = pendingOps.reduce((sum, e) => {
            if (e.type === 'submit-request') return sum - e.days;
            return sum;
          }, 0);

          const expectedAvailable = cachedBalance.availableDays + optimisticDelta;

          if (Math.abs(freshBalance.availableDays - expectedAvailable) > 0.01) {
            // Mismatch! The optimistic update doesn't align with HCM reality
            dispatch(
              addReconciliationAlert({
                id: uuidv4(),
                type: 'optimistic-mismatch',
                employeeId: freshBalance.employeeId,
                locationId: freshBalance.locationId,
                message: `Balance mismatch detected for ${freshBalance.locationName}. Expected ${expectedAvailable} days but HCM reports ${freshBalance.availableDays} days.`,
                previousValue: expectedAvailable,
                currentValue: freshBalance.availableDays,
                detectedAt: new Date().toISOString(),
                dismissed: false,
              })
            );

            // Mark related optimistic entries as mismatched
            pendingOps.forEach((op) => {
              dispatch(
                updateOptimisticStatus({
                  id: op.id,
                  status: 'mismatched',
                  rollbackReason: 'Balance mismatch detected during reconciliation',
                })
              );
            });
          }
        } else if (freshBalance.availableDays !== cachedBalance.availableDays) {
          // No pending ops but balance changed — external mutation
          dispatch(
            addReconciliationAlert({
              id: uuidv4(),
              type: 'balance-changed',
              employeeId: freshBalance.employeeId,
              locationId: freshBalance.locationId,
              message: `Balance updated for ${freshBalance.locationName}: ${cachedBalance.availableDays} → ${freshBalance.availableDays} days`,
              previousValue: cachedBalance.availableDays,
              currentValue: freshBalance.availableDays,
              detectedAt: new Date().toISOString(),
              dismissed: false,
            })
          );

          dispatch(
            addToast({
              id: uuidv4(),
              type: 'info',
              title: 'Balance Updated',
              message: `Your ${freshBalance.locationName} balance changed: ${cachedBalance.availableDays} → ${freshBalance.availableDays} days`,
              duration: TOAST_CONFIG.reconciliationDurationMs,
              createdAt: new Date().toISOString(),
            })
          );
        }
      }

      // 4. Update the cache with fresh data
      queryClient.setQueryData(
        queryKeys.balances.batch(employeeId),
        freshData
      );

      // 5. Cleanup old optimistic entries
      dispatch(cleanupConfirmedEntries(RECONCILIATION_CONFIG.confirmedEntryTtlMs));
      dispatch(cleanupRolledBackEntries(RECONCILIATION_CONFIG.rolledBackVisibilityMs));
    } catch (error) {
      // Reconciliation failures are silent — don't disrupt the user
      if (process.env.NODE_ENV === 'development') {
        console.warn('[Reconciliation] Failed:', error);
      }
    }
  }, [employeeId, queryClient, dispatch, optimisticEntries]);

  // Set up the reconciliation interval
  useEffect(() => {
    if (!enabled || !employeeId) return;

    // Run once immediately on mount
    reconcile();

    // Then run periodically
    intervalRef.current = setInterval(
      reconcile,
      RECONCILIATION_CONFIG.intervalMs
    );

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [enabled, employeeId, reconcile]);

  return { reconcile };
}
