/**
 * POST /api/hcm/requests/:id/approve
 *
 * Approve a pending request (manager action).
 *
 * Simulation headers:
 *   - X-Simulate: conflict | error
 */

import { NextRequest } from 'next/server';
import {
  getRequest,
  setRequestStatus,
  getBalance,
  randomDelay,
} from '@/mocks/hcm-store';

export const dynamic = 'force-dynamic';

export async function POST(
  request: NextRequest,
  ctx: RouteContext<'/api/hcm/requests/[id]/approve'>
) {
  const { id } = await ctx.params;
  const simulate = request.headers.get('X-Simulate');

  // Simulate conflict
  if (simulate === 'conflict') {
    await randomDelay(200, 500);
    return Response.json(
      {
        code: 'CONFLICT',
        message: 'Balance has changed since you last viewed it. Please refresh.',
      },
      { status: 409 }
    );
  }

  // Simulate error
  if (simulate === 'error') {
    return Response.json(
      { code: 'HCM_UNAVAILABLE', message: 'HCM system temporarily unavailable' },
      { status: 503 }
    );
  }

  await randomDelay(300, 700);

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

  // Verify balance is still sufficient at approval time
  const balance = getBalance(existingRequest.employeeId, existingRequest.locationId);
  if (balance && balance.availableDays < existingRequest.days) {
    return Response.json(
      {
        code: 'INSUFFICIENT_BALANCE',
        message: `Balance is now insufficient. Available: ${balance.availableDays} days, Required: ${existingRequest.days} days`,
        details: {
          availableDays: balance.availableDays,
          requestedDays: existingRequest.days,
        },
      },
      { status: 400 }
    );
  }

  let body: { reviewedBy: string; reviewNote?: string } = { reviewedBy: 'unknown' };
  try {
    body = await request.json();
  } catch {
    // Allow empty body — use defaults
  }

  const updated = setRequestStatus(id, 'approved', body.reviewedBy, body.reviewNote);

  return Response.json({ request: updated });
}
