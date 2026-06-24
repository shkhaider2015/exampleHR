/**
 * Balance API service functions.
 * Thin wrappers around the Axios client for type-safe HCM balance operations.
 */

import apiClient from './client';
import { batchBalanceResponseSchema, singleBalanceResponseSchema } from '@/lib/schemas';
import type {
  BatchBalanceResponse,
  SingleBalanceResponse,
} from '@/types/domain';

/** Fetch all balances (batch endpoint — expensive, used for hydration & reconciliation) */
export async function fetchBatchBalances(employeeId?: string): Promise<BatchBalanceResponse> {
  const params = employeeId ? { employeeId } : {};
  const { data } = await apiClient.get<BatchBalanceResponse>('/balances', { params });
  return batchBalanceResponseSchema.parse(data);
}

/** Fetch a single balance cell (real-time endpoint — cheap, used for approval-time validation) */
export async function fetchSingleBalance(
  employeeId: string,
  locationId: string
): Promise<SingleBalanceResponse> {
  const { data } = await apiClient.get<SingleBalanceResponse>(
    `/balances/${employeeId}/${locationId}`
  );
  return singleBalanceResponseSchema.parse(data);
}
