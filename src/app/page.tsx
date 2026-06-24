'use client';

import { useAppSelector, useAppDispatch } from '@/store/hooks';
import { selectCurrentUser, selectIsManager, toggleRole, switchUser } from '@/store/slices/sessionSlice';
import { ToastContainer } from '@/components/ui/Toast';
import { useToastManager } from '@/hooks/useToastManager';
import ErrorBoundary from '@/components/ErrorBoundary';
import BalanceDashboard from '@/features/balances/components/BalanceDashboard';
import RequestForm from '@/features/requests/components/RequestForm';
import RequestList from '@/features/requests/components/RequestList';
import RequestQueue from '@/features/manager/components/RequestQueue';
import { MOCK_EMPLOYEES, MOCK_MANAGER } from '@/lib/constants';
import axios from 'axios';
import { useState } from 'react';

export default function HomePage() {
  const user = useAppSelector(selectCurrentUser);
  const isManager = useAppSelector(selectIsManager);
  const dispatch = useAppDispatch();
  const { toasts, dismissToast } = useToastManager();
  const [bonusMessage, setBonusMessage] = useState('');

  const handleTriggerBonus = async () => {
    try {
      const empId = isManager ? MOCK_EMPLOYEES[0].id : user.userId;
      const locId = isManager ? 'loc-nyc' : 'loc-nyc';
      const res = await axios.post('/api/hcm/simulate/anniversary-bonus', {
        employeeId: empId,
        locationId: locId,
        bonusDays: 3,
      });
      setBonusMessage(res.data.message);
      setTimeout(() => setBonusMessage(''), 5000);
    } catch {
      setBonusMessage('Failed to apply bonus');
      setTimeout(() => setBonusMessage(''), 3000);
    }
  };

  return (
    <div className="min-h-screen bg-surface-50">
      {/* Toast Container */}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />

      {/* Top Navigation */}
      <header className="sticky top-0 z-40 glass border-b border-surface-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            {/* Logo */}
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary-500 to-primary-700 flex items-center justify-center">
                <span className="text-white font-bold text-sm">E</span>
              </div>
              <div>
                <h1 className="text-base font-bold text-surface-900 leading-tight">
                  ExampleHR
                </h1>
                <p className="text-[10px] text-surface-500 -mt-0.5">Time-Off Management</p>
              </div>
            </div>

            {/* Right: User & Role Switcher */}
            <div className="flex items-center gap-4">
              {/* Simulation Controls */}
              <div className="hidden sm:flex items-center gap-2">
                <button
                  onClick={handleTriggerBonus}
                  className="text-xs px-3 py-1.5 rounded-lg bg-warning-50 text-warning-700 border border-warning-200 hover:bg-warning-100 transition-colors font-medium cursor-pointer"
                  title="Simulate an anniversary bonus (external HCM mutation)"
                  id="trigger-bonus-button"
                >
                  🎂 Trigger Bonus
                </button>
                {bonusMessage && (
                  <span className="text-xs text-success-600 animate-fade-in">{bonusMessage}</span>
                )}
              </div>

              {/* Role Switcher */}
              <div className="flex items-center bg-surface-100 rounded-lg p-0.5">
                <button
                  onClick={() => {
                    if (isManager) dispatch(toggleRole());
                  }}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all cursor-pointer ${
                    !isManager
                      ? 'bg-surface-0 text-surface-900 shadow-sm'
                      : 'text-surface-500 hover:text-surface-700'
                  }`}
                  id="role-employee-button"
                >
                  👤 Employee
                </button>
                <button
                  onClick={() => {
                    if (!isManager) dispatch(toggleRole());
                  }}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all cursor-pointer ${
                    isManager
                      ? 'bg-surface-0 text-surface-900 shadow-sm'
                      : 'text-surface-500 hover:text-surface-700'
                  }`}
                  id="role-manager-button"
                >
                  👥 Manager
                </button>
              </div>

              {/* User selector (employee only) */}
              {!isManager && (
                <select
                  value={user.userId}
                  onChange={(e) => {
                    const emp = MOCK_EMPLOYEES.find((emp) => emp.id === e.target.value);
                    if (emp) {
                      dispatch(switchUser({ userId: emp.id, name: emp.name, role: 'employee' }));
                    }
                  }}
                  className="text-xs border border-surface-300 rounded-lg px-2 py-1.5 bg-surface-0 text-surface-700 focus:ring-2 focus:ring-primary-500"
                  id="user-select"
                >
                  {MOCK_EMPLOYEES.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name}
                    </option>
                  ))}
                </select>
              )}

              {/* User Avatar */}
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary-400 to-primary-600 flex items-center justify-center">
                  <span className="text-white text-xs font-bold">
                    {user.name.split(' ').map((n) => n[0]).join('')}
                  </span>
                </div>
                <div className="hidden md:block">
                  <p className="text-sm font-medium text-surface-900 leading-tight">{user.name}</p>
                  <p className="text-[10px] text-surface-500 capitalize">{user.role}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <ErrorBoundary>
          {isManager ? <ManagerView /> : <EmployeeView />}
        </ErrorBoundary>
      </main>

      {/* Footer */}
      <footer className="mt-auto border-t border-surface-200 py-4">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <p className="text-xs text-surface-400 text-center">
            ExampleHR Time-Off Module — Data sourced from HCM (Source of Truth)
          </p>
        </div>
      </footer>
    </div>
  );
}

/** Employee View — balance dashboard + request form + request history */
function EmployeeView() {
  return (
    <div className="space-y-8">
      {/* Header with action */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-surface-900">Dashboard</h2>
          <p className="text-sm text-surface-500 mt-1">
            View your time-off balances and manage requests
          </p>
        </div>
        <RequestForm />
      </div>

      {/* Balance Dashboard */}
      <BalanceDashboard />

      {/* Request History */}
      <RequestList />
    </div>
  );
}

/** Manager View — pending approvals queue */
function ManagerView() {
  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-bold text-surface-900">Manager Dashboard</h2>
        <p className="text-sm text-surface-500 mt-1">
          Review and manage time-off requests from your team
        </p>
      </div>

      <RequestQueue />
    </div>
  );
}
