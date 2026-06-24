import { renderHook, waitFor } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { useBalances } from './useBalances';
import { AppWrapper } from '@/tests/test-utils';

describe('useBalances hook', () => {
  it('should initialize and fetch balances', async () => {
    const { result } = renderHook(() => useBalances('emp-1'), {
      wrapper: AppWrapper,
    });
    
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    
    expect(result.current.balances).toEqual([]);
  });
});
