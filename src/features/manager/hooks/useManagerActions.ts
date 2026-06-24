/**
 * Manager Feature Hooks
 *
 * usePendingRequests — fetch pending requests for manager review
 * useApproveRequest — approve with optimistic update
 * useRejectRequest — reject with optimistic update
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { v4 as uuidv4 } from 'uuid';
import {
  fetchPendingRequests,
  approveRequest,
  rejectRequest,
} from '@/services/api/requests';
import { queryKeys, CACHE_TIMES, TOAST_CONFIG } from '@/lib/constants';
import { useAppDispatch } from '@/store/hooks';
import {
  addOptimisticEntry,
  updateOptimisticStatus,
} from '@/store/slices/optimisticSlice';
import { addToast } from '@/store/slices/uiSlice';
import type { OptimisticEntry } from '@/types/domain';

export function usePendingRequests(managerId?: string) {
  return useQuery({
    queryKey: queryKeys.requests.pending(managerId),
    queryFn: () => fetchPendingRequests(managerId),
    staleTime: CACHE_TIMES.requestsList.staleTime,
    gcTime: CACHE_TIMES.requestsList.gcTime,
    refetchInterval: CACHE_TIMES.requestsList.refetchInterval,
  });
}

export function useApproveRequest() {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();

  return useMutation({
    mutationFn: ({
      requestId,
      reviewedBy,
      reviewNote,
    }: {
      requestId: string;
      reviewedBy: string;
      reviewNote?: string;
      employeeId: string;
      locationId: string;
      days: number;
    }) => approveRequest(requestId, { reviewedBy, reviewNote }),

    onMutate: async (variables) => {
      const optimisticId = uuidv4();

      const entry: OptimisticEntry = {
        id: optimisticId,
        type: 'approve-request',
        status: 'pending',
        requestId: variables.requestId,
        employeeId: variables.employeeId,
        locationId: variables.locationId,
        days: variables.days,
        createdAt: new Date().toISOString(),
      };
      dispatch(addOptimisticEntry(entry));

      return { optimisticId };
    },

    onSuccess: (_data, _variables, context) => {
      if (!context) return;

      dispatch(
        updateOptimisticStatus({
          id: context.optimisticId,
          status: 'confirmed',
        })
      );

      queryClient.invalidateQueries({ queryKey: queryKeys.requests.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.balances.all });

      dispatch(
        addToast({
          id: uuidv4(),
          type: 'success',
          title: 'Request Approved',
          message: 'The time-off request has been approved.',
          duration: TOAST_CONFIG.defaultDurationMs,
          createdAt: new Date().toISOString(),
        })
      );
    },

    onError: (error: { code?: string; message?: string }, _variables, context) => {
      if (!context) return;

      dispatch(
        updateOptimisticStatus({
          id: context.optimisticId,
          status: 'rolled-back',
          rollbackReason: error.message || 'Approval failed',
        })
      );

      dispatch(
        addToast({
          id: uuidv4(),
          type: 'error',
          title: 'Approval Failed',
          message: error.message || 'Failed to approve the request.',
          duration: TOAST_CONFIG.errorDurationMs,
          createdAt: new Date().toISOString(),
        })
      );

      queryClient.invalidateQueries({ queryKey: queryKeys.requests.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.balances.all });
    },
  });
}

export function useRejectRequest() {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();

  return useMutation({
    mutationFn: ({
      requestId,
      reviewedBy,
      reviewNote,
    }: {
      requestId: string;
      reviewedBy: string;
      reviewNote: string;
      employeeId: string;
      locationId: string;
      days: number;
    }) => rejectRequest(requestId, { reviewedBy, reviewNote }),

    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.requests.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.balances.all });

      dispatch(
        addToast({
          id: uuidv4(),
          type: 'info',
          title: 'Request Denied',
          message: 'The time-off request has been denied.',
          duration: TOAST_CONFIG.defaultDurationMs,
          createdAt: new Date().toISOString(),
        })
      );
    },

    onError: (error: { message?: string }) => {
      dispatch(
        addToast({
          id: uuidv4(),
          type: 'error',
          title: 'Rejection Failed',
          message: error.message || 'Failed to reject the request.',
          duration: TOAST_CONFIG.errorDurationMs,
          createdAt: new Date().toISOString(),
        })
      );
    },
  });
}
