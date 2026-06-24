/**
 * GET /api/hcm/requests
 * Fetch all requests, optionally filtered by employeeId.
 *
 * GET /api/hcm/requests/pending
 * Fetch pending requests for manager review.
 */

import { NextRequest } from 'next/server';
import { getAllRequests, randomDelay } from '@/mocks/hcm-store';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  await randomDelay(200, 600);

  const { searchParams } = new URL(request.url);
  const employeeId = searchParams.get('employeeId') ?? undefined;
  const requests = getAllRequests(employeeId);

  return Response.json({ requests });
}
