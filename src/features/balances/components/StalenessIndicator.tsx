'use client';

import { formatDistanceToNow } from 'date-fns';
import Badge from '@/components/ui/Badge';

interface StalenessIndicatorProps {
  lastSyncedAt: string | undefined;
  isStale: boolean;
  isRefetching: boolean;
}

export default function StalenessIndicator({
  lastSyncedAt,
  isStale,
  isRefetching,
}: StalenessIndicatorProps) {
  if (isRefetching) {
    return (
      <Badge variant="info" pulse>
        Syncing...
      </Badge>
    );
  }

  if (!lastSyncedAt) {
    return (
      <Badge variant="default">
        Not synced
      </Badge>
    );
  }

  const timeAgo = formatDistanceToNow(new Date(lastSyncedAt), { addSuffix: true });

  if (isStale) {
    return (
      <Badge variant="warning">
        Last synced {timeAgo}
      </Badge>
    );
  }

  return (
    <Badge variant="success">
      Synced {timeAgo}
    </Badge>
  );
}
