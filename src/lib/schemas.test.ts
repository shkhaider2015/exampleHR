import { describe, it, expect } from 'vitest';
import { balanceSchema } from './schemas';

describe('Zod Schemas', () => {
  it('should validate a correct balance object', () => {
    const validBalance = {
      employeeId: 'emp-1',
      locationId: 'loc-1',
      locationName: 'New York',
      employeeName: 'John Doe',
      totalDays: 20,
      usedDays: 5,
      pendingDays: 2,
      availableDays: 13,
      lastSyncedAt: new Date().toISOString(),
      version: 1,
    };
    
    const result = balanceSchema.safeParse(validBalance);
    expect(result.success).toBe(true);
  });

  it('should reject an invalid balance object', () => {
    const invalidBalance = {
      employeeId: 'emp-1',
    };
    
    const result = balanceSchema.safeParse(invalidBalance);
    expect(result.success).toBe(false);
  });
});
