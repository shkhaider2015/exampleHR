/**
 * POST /api/hcm/simulate/reset
 *
 * Reset all mock HCM data to initial state.
 * Useful for testing and Storybook.
 */

import { resetStore } from '@/mocks/hcm-store';

export const dynamic = 'force-dynamic';

export async function POST() {
  resetStore();
  return Response.json({ message: 'Mock HCM data reset to initial state' });
}
