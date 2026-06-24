'use client';

import { useState } from 'react';
import { format, addDays, differenceInBusinessDays } from 'date-fns';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import { useAppSelector } from '@/store/hooks';
import { selectCurrentUser } from '@/store/slices/sessionSlice';
import { useBalances } from '@/features/balances/hooks/useBalances';
import { useSubmitRequest } from '@/features/requests/hooks/useSubmitRequest';
import type { Balance } from '@/types/domain';

export default function RequestForm() {
  const user = useAppSelector(selectCurrentUser);
  const { balances } = useBalances(user.userId);
  const submitRequest = useSubmitRequest();

  const [isOpen, setIsOpen] = useState(false);
  const [selectedBalance, setSelectedBalance] = useState<Balance | null>(null);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [reason, setReason] = useState('');

  // Calculate days based on date range
  const calculatedDays = startDate && endDate
    ? Math.max(1, differenceInBusinessDays(new Date(endDate), new Date(startDate)) + 1)
    : 0;

  const canSubmit =
    selectedBalance &&
    startDate &&
    endDate &&
    reason.trim() &&
    calculatedDays > 0 &&
    calculatedDays <= (selectedBalance?.availableDays ?? 0) &&
    !submitRequest.isPending;

  const handleSubmit = () => {
    if (!selectedBalance || !canSubmit) return;

    submitRequest.mutate(
      {
        employeeId: user.userId,
        locationId: selectedBalance.locationId,
        startDate,
        endDate,
        days: calculatedDays,
        reason: reason.trim(),
      },
      {
        onSuccess: () => {
          setIsOpen(false);
          setSelectedBalance(null);
          setStartDate('');
          setEndDate('');
          setReason('');
        },
      }
    );
  };

  const handleOpen = (balance?: Balance) => {
    if (balance) setSelectedBalance(balance);
    setIsOpen(true);
  };

  const today = format(new Date(), 'yyyy-MM-dd');
  const minEndDate = startDate || today;

  return (
    <>
      <Button onClick={() => handleOpen()} id="new-request-button">
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
        </svg>
        New Request
      </Button>

      <Modal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        title="Request Time Off"
        size="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setIsOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={!canSubmit}
              isLoading={submitRequest.isPending}
              id="submit-request-button"
            >
              Submit Request
            </Button>
          </>
        }
      >
        <div className="space-y-5">
          {/* Location Select */}
          <div>
            <label className="block text-sm font-medium text-surface-700 mb-1.5">
              Location
            </label>
            <select
              value={selectedBalance?.locationId ?? ''}
              onChange={(e) => {
                const b = balances.find((b) => b.locationId === e.target.value);
                setSelectedBalance(b ?? null);
              }}
              className="w-full px-3 py-2 border border-surface-300 rounded-lg text-sm
                focus:ring-2 focus:ring-primary-500 focus:border-primary-500
                bg-surface-0 text-surface-900"
              id="location-select"
            >
              <option value="">Select a location</option>
              {balances.map((b) => (
                <option key={b.locationId} value={b.locationId}>
                  {b.locationName} — {b.availableDays} days available
                </option>
              ))}
            </select>
          </div>

          {/* Date Range */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-surface-700 mb-1.5">
                Start Date
              </label>
              <input
                type="date"
                value={startDate}
                min={today}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  if (endDate && e.target.value > endDate) setEndDate('');
                }}
                className="w-full px-3 py-2 border border-surface-300 rounded-lg text-sm
                  focus:ring-2 focus:ring-primary-500 focus:border-primary-500
                  bg-surface-0 text-surface-900"
                id="start-date-input"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-surface-700 mb-1.5">
                End Date
              </label>
              <input
                type="date"
                value={endDate}
                min={minEndDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3 py-2 border border-surface-300 rounded-lg text-sm
                  focus:ring-2 focus:ring-primary-500 focus:border-primary-500
                  bg-surface-0 text-surface-900"
                id="end-date-input"
              />
            </div>
          </div>

          {/* Days Summary */}
          {calculatedDays > 0 && selectedBalance && (
            <div className="bg-surface-50 rounded-lg p-4 border border-surface-200">
              <div className="flex justify-between items-center text-sm">
                <span className="text-surface-600">Business days:</span>
                <span className="font-semibold text-surface-900">{calculatedDays} days</span>
              </div>
              <div className="flex justify-between items-center text-sm mt-1">
                <span className="text-surface-600">Current balance:</span>
                <span className="font-semibold text-surface-900">
                  {selectedBalance.availableDays} days
                </span>
              </div>
              <hr className="my-2 border-surface-200" />
              <div className="flex justify-between items-center text-sm">
                <span className="text-surface-600">Remaining after request:</span>
                <span
                  className={`font-bold ${
                    selectedBalance.availableDays - calculatedDays < 0
                      ? 'text-danger-600'
                      : 'text-success-600'
                  }`}
                >
                  {selectedBalance.availableDays - calculatedDays} days
                </span>
              </div>
              {calculatedDays > selectedBalance.availableDays && (
                <p className="text-xs text-danger-600 mt-2">
                  ⚠️ Insufficient balance. You need {calculatedDays - selectedBalance.availableDays} more days.
                </p>
              )}
            </div>
          )}

          {/* Reason */}
          <div>
            <label className="block text-sm font-medium text-surface-700 mb-1.5">
              Reason
            </label>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Describe your time-off reason..."
              rows={3}
              className="w-full px-3 py-2 border border-surface-300 rounded-lg text-sm
                focus:ring-2 focus:ring-primary-500 focus:border-primary-500
                bg-surface-0 text-surface-900 resize-none"
              id="reason-textarea"
            />
          </div>
        </div>
      </Modal>
    </>
  );
}

/** Convenience wrapper to open request form pre-selected */
export function RequestFormTrigger({
  balance,
  children,
}: {
  balance: Balance;
  children?: React.ReactNode;
}) {
  return children ? <>{children}</> : null;
}
