import { z } from 'zod';

export const balanceSchema = z.object({
  employeeId: z.string(),
  locationId: z.string(),
  locationName: z.string(),
  employeeName: z.string(),
  totalDays: z.number(),
  usedDays: z.number(),
  pendingDays: z.number(),
  availableDays: z.number(),
  lastSyncedAt: z.string(),
  version: z.number(),
});

export const requestStatusSchema = z.enum(['pending', 'approved', 'denied', 'cancelled']);

export const timeOffRequestSchema = z.object({
  id: z.string(),
  employeeId: z.string(),
  employeeName: z.string(),
  locationId: z.string(),
  locationName: z.string(),
  startDate: z.string(),
  endDate: z.string(),
  days: z.number(),
  reason: z.string(),
  status: requestStatusSchema,
  createdAt: z.string(),
  updatedAt: z.string(),
  reviewedBy: z.string().optional(),
  reviewedAt: z.string().optional(),
  reviewNote: z.string().optional(),
});

export const batchBalanceResponseSchema = z.object({
  balances: z.array(balanceSchema),
  syncTimestamp: z.string(),
});

export const singleBalanceResponseSchema = z.object({
  balance: balanceSchema,
  syncTimestamp: z.string(),
});
