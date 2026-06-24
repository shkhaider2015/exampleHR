'use client';

import Card from '@/components/ui/Card';
import Badge from '@/components/ui/Badge';
import type { Balance } from '@/types/domain';
import { useHasPendingOps } from '@/features/balances/hooks/useBalances';

interface BalanceCardProps {
  balance: Balance;
  onClick?: () => void;
}

export default function BalanceCard({ balance, onClick }: BalanceCardProps) {
  const hasPending = useHasPendingOps(balance.employeeId, balance.locationId);

  const usagePercent = balance.totalDays > 0
    ? Math.round(((balance.usedDays + balance.pendingDays) / balance.totalDays) * 100)
    : 0;

  const barColor = usagePercent > 80
    ? 'bg-danger-500'
    : usagePercent > 60
    ? 'bg-warning-500'
    : 'bg-primary-500';

  return (
    <Card hover className={`${onClick ? 'cursor-pointer' : ''} relative`}>
      <button
        className="w-full text-left cursor-pointer"
        onClick={onClick}
        type="button"
        id={`balance-card-${balance.employeeId}-${balance.locationId}`}
      >
        {/* Header */}
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <span className="text-lg">📍</span>
            <h3 className="text-sm font-semibold text-surface-700">
              {balance.locationName}
            </h3>
          </div>
          {hasPending && (
            <Badge variant="pending" pulse>
              Pending
            </Badge>
          )}
        </div>

        {/* Available Days — Big number */}
        <div className="mb-4">
          <div className="flex items-baseline gap-1">
            <span
              className={`text-3xl font-bold ${
                hasPending ? 'text-primary-600 animate-pulse-subtle' : 'text-surface-900'
              }`}
            >
              {balance.availableDays}
            </span>
            <span className="text-sm text-surface-500">days available</span>
          </div>
        </div>

        {/* Usage Bar */}
        <div className="mb-3">
          <div className="flex justify-between text-xs text-surface-500 mb-1">
            <span>Used: {balance.usedDays}d</span>
            <span>Total: {balance.totalDays}d</span>
          </div>
          <div className="h-2 bg-surface-100 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${barColor}`}
              style={{ width: `${Math.min(usagePercent, 100)}%` }}
            />
          </div>
        </div>

        {/* Pending info */}
        {balance.pendingDays > 0 && (
          <div className="flex items-center gap-1.5 text-xs text-primary-600 bg-primary-50 px-2 py-1 rounded-md">
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            {balance.pendingDays} days pending approval
          </div>
        )}
      </button>
    </Card>
  );
}
