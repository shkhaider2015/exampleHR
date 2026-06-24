'use client';

import Badge from '@/components/ui/Badge';
import type { RequestStatus } from '@/types/domain';

const statusConfig: Record<RequestStatus, { variant: 'success' | 'warning' | 'danger' | 'pending' | 'default'; label: string }> = {
  pending: { variant: 'pending', label: 'Pending' },
  approved: { variant: 'success', label: 'Approved' },
  denied: { variant: 'danger', label: 'Denied' },
  cancelled: { variant: 'default', label: 'Cancelled' },
};

export default function RequestStatusBadge({
  status,
  isPending = false,
}: {
  status: RequestStatus;
  isPending?: boolean;
}) {
  const config = statusConfig[status];
  return (
    <Badge variant={config.variant} pulse={status === 'pending' || isPending}>
      {config.label}
    </Badge>
  );
}
