/**
 * Axios HTTP client instance with interceptors for:
 * - Request/response logging
 * - Timeout enforcement
 * - Error normalization
 * - Retry logic (via TanStack Query, not Axios — see rationale in TRD)
 *
 * We intentionally keep retry logic in TanStack Query rather than Axios
 * interceptors because TQ already manages retry state, backoff, and
 * integrates with the query cache. Duplicating it here would create
 * conflicting retry behaviors.
 */

import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import { API_CONFIG } from '@/lib/constants';
import type { ApiError } from '@/types/domain';

const apiClient = axios.create({
  baseURL: API_CONFIG.baseUrl,
  timeout: API_CONFIG.timeoutMs,
  headers: {
    'Content-Type': 'application/json',
  },
});

// ─── Request Interceptor ─────────────────────────────────────────────────────

apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    // Attach a timestamp for latency tracking
    config.headers.set('X-Request-Time', new Date().toISOString());

    if (process.env.NODE_ENV === 'development') {
      console.log(
        `[API] ${config.method?.toUpperCase()} ${config.url}`,
        config.params || config.data || ''
      );
    }

    return config;
  },
  (error) => Promise.reject(error)
);

// ─── Response Interceptor ────────────────────────────────────────────────────

apiClient.interceptors.response.use(
  (response) => {
    if (process.env.NODE_ENV === 'development') {
      const requestTime = response.config.headers?.['X-Request-Time'];
      const latency = requestTime
        ? Date.now() - new Date(requestTime as string).getTime()
        : 'unknown';
      console.log(
        `[API] ✓ ${response.config.method?.toUpperCase()} ${response.config.url} (${latency}ms)`,
        response.status
      );
    }
    return response;
  },
  (error: AxiosError<ApiError>) => {
    // Normalize errors into a consistent shape
    const normalizedError: ApiError = {
      code: 'UNKNOWN_ERROR',
      message: 'An unexpected error occurred',
    };

    if (error.response) {
      // Server responded with an error status
      const data = error.response.data;
      normalizedError.code = data?.code || `HTTP_${error.response.status}`;
      normalizedError.message =
        data?.message || error.message || `Request failed with status ${error.response.status}`;
      normalizedError.details = data?.details;
    } else if (error.code === 'ECONNABORTED') {
      normalizedError.code = 'TIMEOUT';
      normalizedError.message =
        'The request timed out. The HCM system may be slow to respond.';
    } else if (error.code === 'ERR_NETWORK') {
      normalizedError.code = 'NETWORK_ERROR';
      normalizedError.message =
        'Unable to reach the server. Please check your connection.';
    } else {
      normalizedError.message = error.message || normalizedError.message;
    }

    if (process.env.NODE_ENV === 'development') {
      console.error(
        `[API] ✗ ${error.config?.method?.toUpperCase()} ${error.config?.url}`,
        normalizedError
      );
    }

    return Promise.reject(normalizedError);
  }
);

export default apiClient;
