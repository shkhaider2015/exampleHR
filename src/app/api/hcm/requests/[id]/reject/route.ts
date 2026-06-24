/**
 * POST /api/hcm/requests/:id/reject
 *
 * Reject a pending request (manager action).
 */

import { NextRequest } from 'next/server';
import { getRequest, setRequestStatus, randomDelay } from '@/mocks/hcm-store';

export const dynamic = 'force-dynamic';

export async function POST(
  request: NextRequest,
  ctx: RouteContext<'/api/hcm/requests/[id]/reject'>
) {
  const { id } = await ctx.params;

  await randomDelay(200, 500);

  const existingRequest = getRequest(id);
  if (!existingRequest) {
    return Response.json(
      { code: 'NOT_FOUND', message: `Request ${id} not found` },
      { status: 404 }
    );
  }

  if (existingRequest.status !== 'pending') {
    return Response.json(
      {
        code: 'ALREADY_PROCESSED',
        message: `Request has already been ${existingRequest.status}`,
      },
      { status: 400 }
    );
  }

  let body: { reviewedBy: string; reviewNote: string } = {
    reviewedBy: 'unknown',
    reviewNote: 'No reason provided',
  };
  try {
    body = await request.json();
  } catch {
    // Allow empty body
  }

  const updated = setRequestStatus(id, 'denied', body.reviewedBy, body.reviewNote);

  return Response.json({ request: updated });
}
