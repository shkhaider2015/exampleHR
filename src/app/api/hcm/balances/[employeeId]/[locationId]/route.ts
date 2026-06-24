/**
 * GET /api/hcm/balances/:employeeId/:locationId
 *
 * Real-time single-cell balance read.
 * Fast and cheap — used for manager approval-time validation.
 *
 * Simulation headers:
 *   - X-Simulate: timeout | error | conflict
 */

import { NextRequest } from 'next/server';
import { getBalance, randomDelay } from '@/mocks/hcm-store';

export const dynamic = 'force-dynamic';

export async function GET(
  request: NextRequest,
  ctx: RouteContext<'/api/hcm/balances/[employeeId]/[locationId]'>
) {
  const { employeeId, locationId } = await ctx.params;
  const simulate = request.headers.get('X-Simulate');

  // Simulate timeout
  if (simulate === 'timeout') {
    await new Promise((resolve) => setTimeout(resolve, 15_000));
    return Response.json(
      { code: 'TIMEOUT', message: 'Request timed out' },
      { status: 504 }
    );
  }

  // Simulate error
  if (simulate === 'error') {
    return Response.json(
      { code: 'HCM_UNAVAILABLE', message: 'HCM system temporarily unavailable' },
      { status: 503 }
    );
  }

  // Real-time endpoint is fast — 100-300ms
  await randomDelay(100, 300);

  const balance = getBalance(employeeId, locationId);

  if (!balance) {
    return Response.json(
      {
        code: 'NOT_FOUND',
        message: `No balance found for employee ${employeeId} at location ${locationId}`,
      },
      { status: 404 }
    );
  }

  return Response.json({
    balance,
    syncTimestamp: new Date().toISOString(),
  });
}
