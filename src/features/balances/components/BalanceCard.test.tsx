import React from 'react';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';
import BalanceCard from './BalanceCard';
import { renderWithProviders } from '@/tests/test-utils';

describe('BalanceCard', () => {
  const mockBalance = {
    employeeId: 'emp-1',
    locationId: 'loc-1',
    locationName: 'New York',
    employeeName: 'John Doe',
    totalDays: 20,
    usedDays: 5,
    pendingDays: 0,
    availableDays: 15,
    lastSyncedAt: new Date().toISOString(),
    version: 1,
  };

  it('renders balance correctly', () => {
    renderWithProviders(<BalanceCard balance={mockBalance} />);
    
    expect(screen.getByText('New York')).toBeInTheDocument();
    expect(screen.getByText('15')).toBeInTheDocument();
    expect(screen.getByText(/days available/i)).toBeInTheDocument();
    expect(screen.getByText(/Used: 5d/i)).toBeInTheDocument();
    expect(screen.getByText(/Total: 20d/i)).toBeInTheDocument();
  });

  it('calls onClick when clicked', async () => {
    const handleClick = vi.fn();
    renderWithProviders(<BalanceCard balance={mockBalance} onClick={handleClick} />);
    
    const button = screen.getByRole('button');
    await userEvent.click(button);
    expect(handleClick).toHaveBeenCalledTimes(1);
  });
});
