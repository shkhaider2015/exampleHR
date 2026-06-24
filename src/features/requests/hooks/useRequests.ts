/**
 * useRequests — Fetch time-off requests for the current employee
 */

import { useQuery } from '@tanstack/react-query';
import { fetchRequests } from '@/services/api/requests';
import { queryKeys, CACHE_TIMES } from '@/lib/constants';

export function useRequests(employeeId: string) {
  return useQuery({
    queryKey: queryKeys.requests.list(employeeId),
    queryFn: () => fetchRequests(employeeId),
    staleTime: CACHE_TIMES.requestsList.staleTime,
    gcTime: CACHE_TIMES.requestsList.gcTime,
    refetchInterval: CACHE_TIMES.requestsList.refetchInterval,
    enabled: !!employeeId,
  });
}
