'use client';

import { useAppSelector } from '@/store/hooks';
import { selectCurrentUser } from '@/store/slices/sessionSlice';
import { selectActiveAlerts } from '@/store/slices/uiSlice';
import { useBalances } from '@/features/balances/hooks/useBalances';
import BalanceCard from './BalanceCard';
import StalenessIndicator from './StalenessIndicator';
import { SkeletonCard } from '@/components/ui/Spinner';
import { useReconciliation } from '@/hooks/useReconciliation';

interface BalanceDashboardProps {
  onSelectBalance?: (employeeId: string, locationId: string) => void;
}

export default function BalanceDashboard({ onSelectBalance }: BalanceDashboardProps) {
  const user = useAppSelector(selectCurrentUser);
  const alerts = useAppSelector(selectActiveAlerts);
  const {
    balances,
    isLoading,
    isError,
    error,
    isStale,
    isFetching,
    syncTimestamp,
    refetch,
  } = useBalances(user.userId);

  // Start background reconciliation
  useReconciliation(user.userId, true);

  // Filter alerts for current user
  const userAlerts = alerts.filter((a) => a.employeeId === user.userId);

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-surface-900">My Time-Off Balances</h2>
          <StalenessIndicator lastSyncedAt={undefined} isStale={false} isRefetching={true} />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="space-y-4">
        <h2 className="text-xl font-bold text-surface-900">My Time-Off Balances</h2>
        <div className="bg-danger-50 border border-danger-200 rounded-xl p-6 text-center">
          <svg className="w-12 h-12 text-danger-400 mx-auto mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4.5c-.77-.833-2.694-.833-3.464 0L3.34 16.5c-.77.833.192 2.5 1.732 2.5z" />
          </svg>
          <h3 className="text-sm font-semibold text-danger-800 mb-1">Unable to load balances</h3>
          <p className="text-xs text-danger-600 mb-4">
            {(error as { message?: string })?.message || 'The HCM system may be temporarily unavailable.'}
          </p>
          <button
            onClick={() => refetch()}
            className="text-sm font-medium text-primary-600 hover:text-primary-700 underline cursor-pointer"
          >
            Try again
          </button>
        </div>
      </div>
    );
  }

  if (balances.length === 0) {
    return (
      <div className="space-y-4">
        <h2 className="text-xl font-bold text-surface-900">My Time-Off Balances</h2>
        <div className="bg-surface-50 border border-surface-200 rounded-xl p-12 text-center">
          <span className="text-4xl mb-4 block">🏖️</span>
          <h3 className="text-lg font-semibold text-surface-700 mb-1">No balances found</h3>
          <p className="text-sm text-surface-500">
            You don&apos;t have any time-off balances assigned yet. Contact HR for assistance.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-surface-900">My Time-Off Balances</h2>
        <StalenessIndicator
          lastSyncedAt={syncTimestamp}
          isStale={isStale}
          isRefetching={isFetching}
        />
      </div>

      {/* Reconciliation Alerts */}
      {userAlerts.length > 0 && (
        <div className="space-y-2">
          {userAlerts.map((alert) => (
            <div
              key={alert.id}
              className="flex items-center gap-3 bg-info-50 border border-info-200 rounded-lg p-3 animate-fade-in"
            >
              <svg className="w-5 h-5 text-info-500 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <p className="text-sm text-info-800 flex-1">{alert.message}</p>
            </div>
          ))}
        </div>
      )}

      {/* Balance Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {balances.map((balance) => (
          <BalanceCard
            key={`${balance.employeeId}-${balance.locationId}`}
            balance={balance}
            onClick={() => onSelectBalance?.(balance.employeeId, balance.locationId)}
          />
        ))}
      </div>
    </div>
  );
}
