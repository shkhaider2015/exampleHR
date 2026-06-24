/**
 * GET  /api/hcm/requests/:id       — Fetch a single request
 * POST /api/hcm/requests/:id/approve — Approve a pending request
 * POST /api/hcm/requests/:id/reject  — Reject a pending request
 */

import { NextRequest } from 'next/server';
import { getRequest, randomDelay } from '@/mocks/hcm-store';

export const dynamic = 'force-dynamic';

export async function GET(
  request: NextRequest,
  ctx: RouteContext<'/api/hcm/requests/[id]'>
) {
  const { id } = await ctx.params;
  await randomDelay(100, 300);

  const req = getRequest(id);
  if (!req) {
    return Response.json(
      { code: 'NOT_FOUND', message: `Request ${id} not found` },
      { status: 404 }
    );
  }

  return Response.json({ request: req });
}
