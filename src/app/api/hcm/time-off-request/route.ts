/**
 * POST /api/hcm/time-off-request
 *
 * Submit a new time-off request.
 *
 * Can simulate:
 *   - Success (normal)
 *   - Insufficient balance (400)
 *   - Conflict (409)
 *   - Silent failure (200 but no balance deduction)
 *   - Timeout
 *   - Random server error
 *
 * Simulation headers:
 *   - X-Simulate: timeout | conflict | silent-failure | error
 */

import { NextRequest } from 'next/server';
import {
  createRequest,
  getBalance,
  randomDelay,
  shouldSimulateError,
} from '@/mocks/hcm-store';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const simulate = request.headers.get('X-Simulate');

  // Simulate timeout
  if (simulate === 'timeout') {
    await new Promise((resolve) => setTimeout(resolve, 15_000));
    return Response.json(
      { code: 'TIMEOUT', message: 'Request timed out' },
      { status: 504 }
    );
  }

  // Simulate random error
  if (simulate === 'error' || shouldSimulateError()) {
    return Response.json(
      { code: 'HCM_UNAVAILABLE', message: 'HCM system temporarily unavailable' },
      { status: 503 }
    );
  }

  // Simulate conflict
  if (simulate === 'conflict') {
    await randomDelay(200, 500);
    return Response.json(
      {
        code: 'CONFLICT',
        message: 'Balance has been modified since last read. Please refresh and try again.',
      },
      { status: 409 }
    );
  }

  // Normal processing delay
  await randomDelay(300, 800);

  let body: {
    employeeId: string;
    locationId: string;
    startDate: string;
    endDate: string;
    days: number;
    reason: string;
  };

  try {
    body = await request.json();
  } catch {
    return Response.json(
      { code: 'INVALID_BODY', message: 'Request body must be valid JSON' },
      { status: 400 }
    );
  }

  // Validate required fields
  if (!body.employeeId || !body.locationId || !body.startDate || !body.endDate || !body.days) {
    return Response.json(
      { code: 'VALIDATION_ERROR', message: 'Missing required fields' },
      { status: 400 }
    );
  }

  // Check balance exists
  const balance = getBalance(body.employeeId, body.locationId);
  if (!balance) {
    return Response.json(
      {
        code: 'INVALID_DIMENSION',
        message: `Invalid dimension combination: employee ${body.employeeId} at location ${body.locationId}`,
      },
      { status: 400 }
    );
  }

  // Check sufficient balance
  if (balance.availableDays < body.days) {
    return Response.json(
      {
        code: 'INSUFFICIENT_BALANCE',
        message: `Insufficient balance. Available: ${balance.availableDays} days, Requested: ${body.days} days`,
        details: {
          availableDays: balance.availableDays,
          requestedDays: body.days,
        },
      },
      { status: 400 }
    );
  }

  // Silent failure simulation: return 200 but don't deduct balance
  const isSilentFailure = simulate === 'silent-failure';

  const { request: createdRequest, error } = createRequest(body, isSilentFailure);

  if (error) {
    return Response.json(
      { code: 'CREATE_FAILED', message: error },
      { status: 400 }
    );
  }

  return Response.json({ request: createdRequest }, { status: 201 });
}
