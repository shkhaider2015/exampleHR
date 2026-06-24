/**
 * GET /api/hcm/requests/pending
 * Fetch pending requests for manager review.
 */

import { NextRequest } from 'next/server';
import { getPendingRequests, randomDelay } from '@/mocks/hcm-store';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  await randomDelay(200, 600);

  const { searchParams } = new URL(request.url);
  const managerId = searchParams.get('managerId') ?? undefined;
  const requests = getPendingRequests(managerId);

  return Response.json({ requests });
}
