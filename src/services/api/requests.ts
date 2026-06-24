/**
 * Request API service functions.
 * Thin wrappers around the Axios client for type-safe HCM request operations.
 */

import apiClient from './client';
import type {
  TimeOffRequest,
  SubmitRequestPayload,
  ApproveRequestPayload,
  RejectRequestPayload,
} from '@/types/domain';

/** Fetch all time-off requests, optionally filtered by employee */
export async function fetchRequests(employeeId?: string): Promise<TimeOffRequest[]> {
  const params = employeeId ? { employeeId } : {};
  const { data } = await apiClient.get<{ requests: TimeOffRequest[] }>('/requests', { params });
  return data.requests;
}

/** Fetch pending requests for manager review */
export async function fetchPendingRequests(managerId?: string): Promise<TimeOffRequest[]> {
  const params = managerId ? { managerId } : {};
  const { data } = await apiClient.get<{ requests: TimeOffRequest[] }>('/requests/pending', {
    params,
  });
  return data.requests;
}

/** Fetch a single request by ID */
export async function fetchRequest(requestId: string): Promise<TimeOffRequest> {
  const { data } = await apiClient.get<{ request: TimeOffRequest }>(`/requests/${requestId}`);
  return data.request;
}

/** Submit a new time-off request */
export async function submitTimeOffRequest(
  payload: SubmitRequestPayload
): Promise<TimeOffRequest> {
  const { data } = await apiClient.post<{ request: TimeOffRequest }>(
    '/time-off-request',
    payload
  );
  return data.request;
}

/** Approve a pending request (manager action) */
export async function approveRequest(
  requestId: string,
  payload: ApproveRequestPayload
): Promise<TimeOffRequest> {
  const { data } = await apiClient.post<{ request: TimeOffRequest }>(
    `/requests/${requestId}/approve`,
    payload
  );
  return data.request;
}

/** Reject a pending request (manager action) */
export async function rejectRequest(
  requestId: string,
  payload: RejectRequestPayload
): Promise<TimeOffRequest> {
  const { data } = await apiClient.post<{ request: TimeOffRequest }>(
    `/requests/${requestId}/reject`,
    payload
  );
  return data.request;
}
