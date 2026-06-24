/**
 * useSubmitRequest — Optimistic time-off request submission
 *
 * This hook implements the full optimistic update cycle:
 * 1. Immediately update UI (Redux ledger + TQ cache)
 * 2. Send request to HCM
 * 3. On success: confirm optimistic entry
 * 4. On failure: rollback and show error
 *
 * This is the most complex hook in the application and the centerpiece
 * of the "instant but honest" UX pattern.
 */

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { v4 as uuidv4 } from 'uuid';
import { submitTimeOffRequest } from '@/services/api/requests';
import { queryKeys, TOAST_CONFIG } from '@/lib/constants';
import { useAppDispatch } from '@/store/hooks';
import {
  addOptimisticEntry,
  updateOptimisticStatus,
} from '@/store/slices/optimisticSlice';
import { addToast } from '@/store/slices/uiSlice';
import type {
  SubmitRequestPayload,
  OptimisticEntry,
  BatchBalanceResponse,
  TimeOffRequest,
} from '@/types/domain';

export function useSubmitRequest() {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();

  return useMutation({
    mutationFn: submitTimeOffRequest,

    onMutate: async (payload: SubmitRequestPayload) => {
      // 1. Generate optimistic entry ID
      const optimisticId = uuidv4();

      // 2. Cancel any outgoing refetches to avoid overwriting our optimistic update
      await queryClient.cancelQueries({
        queryKey: queryKeys.balances.batch(payload.employeeId),
      });

      // 3. Snapshot the previous balance data for rollback
      const previousBalances = queryClient.getQueryData<BatchBalanceResponse>(
        queryKeys.balances.batch(payload.employeeId)
      );

      // 4. Add optimistic entry to Redux ledger
      const entry: OptimisticEntry = {
        id: optimisticId,
        type: 'submit-request',
        status: 'pending',
        requestId: '', // Will be populated on success
        employeeId: payload.employeeId,
        locationId: payload.locationId,
        days: payload.days,
        createdAt: new Date().toISOString(),
      };
      dispatch(addOptimisticEntry(entry));

      // 5. Show pending toast
      dispatch(
        addToast({
          id: uuidv4(),
          type: 'info',
          title: 'Request Submitted',
          message: `Your ${payload.days}-day time-off request is being processed...`,
          duration: TOAST_CONFIG.defaultDurationMs,
          createdAt: new Date().toISOString(),
        })
      );

      // Return context for rollback
      return { optimisticId, previousBalances };
    },

    onSuccess: (data: TimeOffRequest, _payload, context) => {
      if (!context) return;

      // Confirm the optimistic entry
      dispatch(
        updateOptimisticStatus({
          id: context.optimisticId,
          status: 'confirmed',
        })
      );

      // Invalidate queries to get fresh data
      queryClient.invalidateQueries({
        queryKey: queryKeys.balances.all,
      });
      queryClient.invalidateQueries({
        queryKey: queryKeys.requests.all,
      });

      // Success toast
      dispatch(
        addToast({
          id: uuidv4(),
          type: 'success',
          title: 'Request Confirmed',
          message: `Your ${data.days}-day time-off request has been submitted successfully.`,
          duration: TOAST_CONFIG.defaultDurationMs,
          createdAt: new Date().toISOString(),
        })
      );
    },

    onError: (error: { code?: string; message?: string }, payload, context) => {
      if (!context) return;

      // Rollback: restore previous balance data in TQ cache
      if (context.previousBalances) {
        queryClient.setQueryData(
          queryKeys.balances.batch(payload.employeeId),
          context.previousBalances
        );
      }

      // Mark optimistic entry as rolled back
      dispatch(
        updateOptimisticStatus({
          id: context.optimisticId,
          status: 'rolled-back',
          rollbackReason: error.message || 'Request failed',
        })
      );

      // Error toast with specific message
      const isInsufficientBalance = error.code === 'INSUFFICIENT_BALANCE';
      dispatch(
        addToast({
          id: uuidv4(),
          type: 'error',
          title: isInsufficientBalance
            ? 'Insufficient Balance'
            : 'Request Failed',
          message: error.message || 'An unexpected error occurred. Your balance has been restored.',
          duration: TOAST_CONFIG.errorDurationMs,
          createdAt: new Date().toISOString(),
        })
      );

      // Refetch to ensure cache is in sync
      queryClient.invalidateQueries({
        queryKey: queryKeys.balances.all,
      });
    },
  });
}
