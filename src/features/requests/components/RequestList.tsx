'use client';

import { format } from 'date-fns';
import Card from '@/components/ui/Card';
import { useAppSelector } from '@/store/hooks';
import { selectCurrentUser } from '@/store/slices/sessionSlice';
import { useRequests } from '@/features/requests/hooks/useRequests';
import RequestStatusBadge from './RequestStatusBadge';
import { SkeletonCard } from '@/components/ui/Spinner';
import type { TimeOffRequest } from '@/types/domain';

export default function RequestList() {
  const user = useAppSelector(selectCurrentUser);
  const { data: requests, isLoading, isError } = useRequests(user.userId);

  if (isLoading) {
    return (
      <div className="space-y-4">
        <h2 className="text-xl font-bold text-surface-900">My Requests</h2>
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
        <h2 className="text-xl font-bold text-surface-900">My Requests</h2>
        <div className="bg-danger-50 border border-danger-200 rounded-xl p-6 text-center">
          <p className="text-sm text-danger-700">Unable to load requests.</p>
        </div>
      </div>
    );
  }

  if (!requests || requests.length === 0) {
    return (
      <div className="space-y-4">
        <h2 className="text-xl font-bold text-surface-900">My Requests</h2>
        <div className="bg-surface-50 border border-surface-200 rounded-xl p-8 text-center">
          <span className="text-3xl mb-3 block">📋</span>
          <h3 className="text-base font-semibold text-surface-700 mb-1">No requests yet</h3>
          <p className="text-sm text-surface-500">
            Submit a time-off request to get started.
          </p>
        </div>
      </div>
    );
  }

  // Sort: pending first, then by date
  const sorted = [...requests].sort((a, b) => {
    if (a.status === 'pending' && b.status !== 'pending') return -1;
    if (a.status !== 'pending' && b.status === 'pending') return 1;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold text-surface-900">My Requests</h2>
      <div className="space-y-3">
        {sorted.map((request) => (
          <RequestCard key={request.id} request={request} />
        ))}
      </div>
    </div>
  );
}

function RequestCard({ request }: { request: TimeOffRequest }) {
  return (
    <Card hover padding="md">
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <div className="flex items-center gap-3 mb-2">
            <h3 className="text-sm font-semibold text-surface-900">
              {request.days} {request.days === 1 ? 'day' : 'days'} — {request.locationName}
            </h3>
            <RequestStatusBadge status={request.status} />
          </div>
          <p className="text-xs text-surface-500 mb-1">
            {format(new Date(request.startDate), 'MMM d, yyyy')}
            {request.startDate !== request.endDate &&
              ` — ${format(new Date(request.endDate), 'MMM d, yyyy')}`}
          </p>
          <p className="text-xs text-surface-600 line-clamp-1">{request.reason}</p>
          {request.reviewNote && (
            <p className="text-xs text-surface-500 mt-1 italic">
              Review: &ldquo;{request.reviewNote}&rdquo;
            </p>
          )}
        </div>
        <span className="text-xs text-surface-400">
          {format(new Date(request.createdAt), 'MMM d')}
        </span>
      </div>
    </Card>
  );
}
