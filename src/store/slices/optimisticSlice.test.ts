import { describe, it, expect } from 'vitest';
import reducer, {
  addOptimisticEntry,
  updateOptimisticStatus,
  removeOptimisticEntry,
  selectOptimisticDelta,
  selectHasPendingOps,
} from './optimisticSlice';
import type { OptimisticEntry } from '@/types/domain';

const mockEntry: OptimisticEntry = {
  id: 'test-1',
  type: 'submit-request',
  status: 'pending',
  requestId: 'req-1',
  employeeId: 'emp-1',
  locationId: 'loc-1',
  days: 2,
  createdAt: new Date().toISOString(),
};

describe('optimisticSlice', () => {
  it('should return the initial state', () => {
    expect(reducer(undefined, { type: 'unknown' })).toEqual({ entries: [] });
  });

  it('should handle addOptimisticEntry', () => {
    const nextState = reducer({ entries: [] }, addOptimisticEntry(mockEntry));
    expect(nextState.entries).toHaveLength(1);
    expect(nextState.entries[0]).toEqual(mockEntry);
  });

  it('should handle updateOptimisticStatus', () => {
    const initialState = { entries: [mockEntry] };
    const nextState = reducer(
      initialState,
      updateOptimisticStatus({ id: 'test-1', status: 'confirmed' })
    );
    expect(nextState.entries[0].status).toBe('confirmed');
  });

  it('should handle removeOptimisticEntry', () => {
    const initialState = { entries: [mockEntry] };
    const nextState = reducer(initialState, removeOptimisticEntry('test-1'));
    expect(nextState.entries).toHaveLength(0);
  });

  it('should calculate optimistic delta correctly', () => {
    const state = { optimistic: { entries: [mockEntry] } };
    const delta = selectOptimisticDelta(state, 'emp-1', 'loc-1');
    expect(delta).toBe(-2);
  });

  it('should determine pending ops correctly', () => {
    const state = { optimistic: { entries: [mockEntry] } };
    const hasPending = selectHasPendingOps(state, 'emp-1', 'loc-1');
    expect(hasPending).toBe(true);
    const noPending = selectHasPendingOps(state, 'emp-2', 'loc-1');
    expect(noPending).toBe(false);
  });
});
