/**
 * GET /api/hcm/balances
 *
 * Batch endpoint — returns the full corpus of balances.
 * Simulates the expensive HCM batch read.
 *
 * Query params:
 *   - employeeId: optional filter
 *
 * Simulation headers:
 *   - X-Simulate: timeout | error
 */

import { NextRequest } from 'next/server';
import {
  getAllBalances,
  randomDelay,
  shouldSimulateError,
} from '@/mocks/hcm-store';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const simulate = request.headers.get('X-Simulate');

  // Simulate timeout
  if (simulate === 'timeout') {
    await new Promise((resolve) => setTimeout(resolve, 15_000));
    return Response.json(
      { code: 'TIMEOUT', message: 'Request timed out' },
      { status: 504 }
    );
  }

  // Simulate random server error (10% chance)
  if (simulate === 'error' || shouldSimulateError()) {
    return Response.json(
      { code: 'HCM_UNAVAILABLE', message: 'HCM system temporarily unavailable' },
      { status: 503 }
    );
  }

  // Batch endpoint is expensive — simulate 500-1500ms delay
  await randomDelay(500, 1500);

  const { searchParams } = new URL(request.url);
  const employeeId = searchParams.get('employeeId') ?? undefined;
  const balances = getAllBalances(employeeId);

  return Response.json({
    balances,
    syncTimestamp: new Date().toISOString(),
  });
}
