/**
 * POST /api/hcm/simulate/anniversary-bonus
 *
 * Simulation endpoint — triggers an anniversary bonus for an employee.
 * This simulates an external HCM mutation that happens outside of ExampleHR.
 *
 * Body: { employeeId, locationId, bonusDays? }
 */

import { NextRequest } from 'next/server';
import { applyAnniversaryBonus } from '@/mocks/hcm-store';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  let body: { employeeId: string; locationId: string; bonusDays?: number };

  try {
    body = await request.json();
  } catch {
    return Response.json(
      { code: 'INVALID_BODY', message: 'Request body must be valid JSON' },
      { status: 400 }
    );
  }

  if (!body.employeeId || !body.locationId) {
    return Response.json(
      { code: 'VALIDATION_ERROR', message: 'employeeId and locationId are required' },
      { status: 400 }
    );
  }

  const updated = applyAnniversaryBonus(
    body.employeeId,
    body.locationId,
    body.bonusDays ?? 3
  );

  if (!updated) {
    return Response.json(
      { code: 'NOT_FOUND', message: 'Balance not found for this employee/location' },
      { status: 404 }
    );
  }

  return Response.json({
    message: `Anniversary bonus of ${body.bonusDays ?? 3} days applied`,
    balance: updated,
  });
}
