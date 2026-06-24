/**
 * TanStack Query Provider
 *
 * Configures the QueryClient with defaults aligned to our cache strategy.
 * Retry is handled here (not in Axios) to integrate with the query cache.
 */

'use client';

import { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RETRY_CONFIG } from '@/lib/constants';

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // Retry with exponential backoff
        retry: RETRY_CONFIG.maxRetries,
        retryDelay: (attemptIndex) =>
          Math.min(
            RETRY_CONFIG.initialDelayMs * Math.pow(RETRY_CONFIG.backoffMultiplier, attemptIndex),
            RETRY_CONFIG.maxDelayMs
          ),
        // Refetch on window focus (built-in reconciliation trigger)
        refetchOnWindowFocus: true,
        // Don't refetch on mount if data is still fresh
        refetchOnMount: true,
      },
      mutations: {
        retry: 0, // Mutations should not auto-retry (user should decide)
      },
    },
  });
}

export default function QueryProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [queryClient] = useState(makeQueryClient);

  return (
    <QueryClientProvider client={queryClient}>
      {children}
    </QueryClientProvider>
  );
}
