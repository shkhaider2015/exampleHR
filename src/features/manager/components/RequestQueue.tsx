'use client';

import { useState } from 'react';
import { format } from 'date-fns';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import Badge from '@/components/ui/Badge';
import Modal from '@/components/ui/Modal';
import RequestStatusBadge from '@/features/requests/components/RequestStatusBadge';
import { SkeletonCard } from '@/components/ui/Spinner';
import { useAppSelector } from '@/store/hooks';
import { selectCurrentUser } from '@/store/slices/sessionSlice';
import {
  usePendingRequests,
  useApproveRequest,
  useRejectRequest,
} from '@/features/manager/hooks/useManagerActions';
import { useSingleBalance } from '@/features/balances/hooks/useBalances';
import type { TimeOffRequest } from '@/types/domain';

export default function RequestQueue() {
  const user = useAppSelector(selectCurrentUser);
  const { data: requests, isLoading, isError, refetch } = usePendingRequests(user.userId);

  if (isLoading) {
    return (
      <div className="space-y-4">
        <h2 className="text-xl font-bold text-surface-900">Pending Approvals</h2>
        <div className="space-y-3">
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
        <h2 className="text-xl font-bold text-surface-900">Pending Approvals</h2>
        <div className="bg-danger-50 border border-danger-200 rounded-xl p-6 text-center">
          <p className="text-sm text-danger-700 mb-3">Unable to load pending requests.</p>
          <button
            onClick={() => refetch()}
            className="text-sm text-primary-600 underline cursor-pointer"
          >
            Try again
          </button>
        </div>
      </div>
    );
  }

  if (!requests || requests.length === 0) {
    return (
      <div className="space-y-4">
        <h2 className="text-xl font-bold text-surface-900">Pending Approvals</h2>
        <div className="bg-surface-50 border border-surface-200 rounded-xl p-8 text-center">
          <span className="text-3xl mb-3 block">✅</span>
          <h3 className="text-base font-semibold text-surface-700 mb-1">All caught up!</h3>
          <p className="text-sm text-surface-500">No pending requests to review.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-surface-900">Pending Approvals</h2>
        <Badge variant="pending" pulse>
          {requests.length} pending
        </Badge>
      </div>
      <div className="space-y-3">
        {requests.map((request) => (
          <ReviewCard key={request.id} request={request} />
        ))}
      </div>
    </div>
  );
}

function ReviewCard({ request }: { request: TimeOffRequest }) {
  const user = useAppSelector(selectCurrentUser);
  const approveRequest = useApproveRequest();
  const rejectRequest = useRejectRequest();
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectNote, setRejectNote] = useState('');

  // Fetch live balance for this employee/location (fresh, not cached)
  const { data: liveBalance, isStale: isBalanceStale, isFetching: isBalanceFetching } =
    useSingleBalance(request.employeeId, request.locationId);

  const handleApprove = () => {
    approveRequest.mutate({
      requestId: request.id,
      reviewedBy: user.userId,
      employeeId: request.employeeId,
      locationId: request.locationId,
      days: request.days,
    });
  };

  const handleReject = () => {
    rejectRequest.mutate(
      {
        requestId: request.id,
        reviewedBy: user.userId,
        reviewNote: rejectNote || 'Request denied by manager',
        employeeId: request.employeeId,
        locationId: request.locationId,
        days: request.days,
      },
      {
        onSuccess: () => {
          setShowRejectModal(false);
          setRejectNote('');
        },
      }
    );
  };

  const currentBalance = liveBalance?.balance;
  const isInsufficientNow = currentBalance
    ? currentBalance.availableDays < request.days
    : false;

  return (
    <>
      <Card hover padding="md" className="animate-fade-in">
        <div className="flex flex-col gap-4">
          {/* Header */}
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <h3 className="text-sm font-semibold text-surface-900">
                  {request.employeeName}
                </h3>
                <RequestStatusBadge status={request.status} />
              </div>
              <p className="text-xs text-surface-500">
                {request.days} {request.days === 1 ? 'day' : 'days'} — {request.locationName}
              </p>
              <p className="text-xs text-surface-500 mt-0.5">
                {format(new Date(request.startDate), 'MMM d, yyyy')}
                {request.startDate !== request.endDate &&
                  ` — ${format(new Date(request.endDate), 'MMM d, yyyy')}`}
              </p>
            </div>
            <span className="text-xs text-surface-400">
              {format(new Date(request.createdAt), 'MMM d, h:mm a')}
            </span>
          </div>

          {/* Reason */}
          <p className="text-sm text-surface-600">{request.reason}</p>

          {/* Live Balance Context */}
          <div className="bg-surface-50 rounded-lg p-3 border border-surface-200">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-surface-600">
                Current balance ({request.locationName}):
              </span>
              <div className="flex items-center gap-2">
                {isBalanceFetching ? (
                  <span className="text-xs text-surface-400 animate-pulse-subtle">
                    Checking...
                  </span>
                ) : currentBalance ? (
                  <>
                    <span
                      className={`text-sm font-bold ${
                        isInsufficientNow ? 'text-danger-600' : 'text-surface-900'
                      }`}
                    >
                      {currentBalance.availableDays} days available
                    </span>
                    {isBalanceStale && (
                      <Badge variant="warning" size="sm">
                        May be stale
                      </Badge>
                    )}
                  </>
                ) : (
                  <span className="text-xs text-surface-400">Unavailable</span>
                )}
              </div>
            </div>
            {isInsufficientNow && (
              <p className="text-xs text-danger-600 mt-1.5">
                ⚠️ Balance is now insufficient for this request.
              </p>
            )}
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2 pt-1">
            <Button
              variant="primary"
              size="sm"
              onClick={handleApprove}
              isLoading={approveRequest.isPending}
              disabled={isInsufficientNow}
              id={`approve-${request.id}`}
            >
              Approve
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={() => setShowRejectModal(true)}
              disabled={rejectRequest.isPending}
              id={`deny-${request.id}`}
            >
              Deny
            </Button>
            {isInsufficientNow && (
              <span className="text-xs text-danger-600 ml-2">
                Cannot approve — insufficient balance
              </span>
            )}
          </div>
        </div>
      </Card>

      {/* Reject Modal */}
      <Modal
        isOpen={showRejectModal}
        onClose={() => setShowRejectModal(false)}
        title="Deny Request"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setShowRejectModal(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={handleReject}
              isLoading={rejectRequest.isPending}
              id="confirm-reject-button"
            >
              Deny Request
            </Button>
          </>
        }
      >
        <div>
          <p className="text-sm text-surface-600 mb-3">
            Denying {request.employeeName}&apos;s request for {request.days} days at{' '}
            {request.locationName}.
          </p>
          <label className="block text-sm font-medium text-surface-700 mb-1.5">
            Reason for denial
          </label>
          <textarea
            value={rejectNote}
            onChange={(e) => setRejectNote(e.target.value)}
            placeholder="Provide a reason for denying this request..."
            rows={3}
            className="w-full px-3 py-2 border border-surface-300 rounded-lg text-sm
              focus:ring-2 focus:ring-primary-500 focus:border-primary-500
              bg-surface-0 text-surface-900 resize-none"
            id="reject-reason-textarea"
          />
        </div>
      </Modal>
    </>
  );
}
