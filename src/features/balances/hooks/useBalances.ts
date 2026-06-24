/**
 * useBalances — Core balance data hook
 *
 * Combines TanStack Query server state with Redux optimistic overlays.
 * This is the "bridge" between the two state systems.
 *
 * Data Flow:
 * 1. TanStack Query fetches balances from HCM (cached)
 * 2. Redux optimistic ledger provides pending mutation deltas
 * 3. This hook merges them: displayed balance = server balance + optimistic delta
 * 4. Components see a single, unified balance that "feels instant"
 */

import { useQuery } from '@tanstack/react-query';
import { fetchBatchBalances, fetchSingleBalance } from '@/services/api/balances';
import { queryKeys, CACHE_TIMES } from '@/lib/constants';
import { useAppSelector } from '@/store/hooks';
import { selectOptimisticDelta, selectHasPendingOps } from '@/store/slices/optimisticSlice';
import type { Balance } from '@/types/domain';

/** Fetch all balances for an employee with optimistic overlay */
export function useBalances(employeeId: string) {
  const query = useQuery({
    queryKey: queryKeys.balances.batch(employeeId),
    queryFn: () => fetchBatchBalances(employeeId),
    staleTime: CACHE_TIMES.batchBalances.staleTime,
    gcTime: CACHE_TIMES.batchBalances.gcTime,
    refetchInterval: CACHE_TIMES.batchBalances.refetchInterval,
    enabled: !!employeeId,
  });

  // Get optimistic entries from Redux
  const optimisticEntries = useAppSelector((state) => state.optimistic.entries);

  // Compute merged balances with optimistic overlays
  const balancesWithOptimistic: Balance[] | undefined = query.data?.balances.map(
    (balance) => {
      const delta = optimisticEntries
        .filter(
          (e) =>
            e.employeeId === balance.employeeId &&
            e.locationId === balance.locationId &&
            e.status === 'pending'
        )
        .reduce((sum, e) => {
          if (e.type === 'submit-request') return sum - e.days;
          return sum;
        }, 0);

      if (delta === 0) return balance;

      return {
        ...balance,
        availableDays: balance.availableDays + delta,
        pendingDays: balance.pendingDays - delta,
      };
    }
  );

  return {
    ...query,
    balances: balancesWithOptimistic ?? [],
    serverBalances: query.data?.balances ?? [],
    syncTimestamp: query.data?.syncTimestamp,
    isStale: query.isStale,
  };
}

/** Fetch a single balance (real-time, no optimistic overlay — for manager approval) */
export function useSingleBalance(employeeId: string, locationId: string) {
  return useQuery({
    queryKey: queryKeys.balances.single(employeeId, locationId),
    queryFn: () => fetchSingleBalance(employeeId, locationId),
    staleTime: CACHE_TIMES.singleBalance.staleTime,
    gcTime: CACHE_TIMES.singleBalance.gcTime,
    enabled: !!employeeId && !!locationId,
  });
}

/** Check if a specific balance cell has pending optimistic operations */
export function useHasPendingOps(employeeId: string, locationId: string) {
  return useAppSelector((state) => selectHasPendingOps(state, employeeId, locationId));
}

/** Get the optimistic delta for a specific balance cell */
export function useOptimisticDelta(employeeId: string, locationId: string) {
  return useAppSelector((state) => selectOptimisticDelta(state, employeeId, locationId));
}
