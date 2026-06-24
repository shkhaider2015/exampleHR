/**
 * Session State — Redux Slice
 *
 * Manages user identity and role.
 * In production this would come from an auth provider.
 * For this demo, it uses a role-switcher pattern.
 */

import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import type { UserSession, UserRole } from '@/types/domain';
import { MOCK_EMPLOYEES, MOCK_MANAGER } from '@/lib/constants';

interface SessionState {
  currentUser: UserSession;
}

const initialState: SessionState = {
  currentUser: {
    userId: MOCK_EMPLOYEES[0].id,
    name: MOCK_EMPLOYEES[0].name,
    role: 'employee',
  },
};

const sessionSlice = createSlice({
  name: 'session',
  initialState,
  reducers: {
    /** Switch to a different user (for demo purposes) */
    switchUser(
      state,
      action: PayloadAction<{ userId: string; name: string; role: UserRole }>
    ) {
      state.currentUser = {
        userId: action.payload.userId,
        name: action.payload.name,
        role: action.payload.role,
        managedEmployeeIds:
          action.payload.role === 'manager'
            ? [...MOCK_MANAGER.managedEmployeeIds]
            : undefined,
      };
    },

    /** Quick role toggle (switches between Alice/Employee and Diana/Manager) */
    toggleRole(state) {
      if (state.currentUser.role === 'employee') {
        state.currentUser = {
          userId: MOCK_MANAGER.id,
          name: MOCK_MANAGER.name,
          role: 'manager',
          managedEmployeeIds: [...MOCK_MANAGER.managedEmployeeIds],
        };
      } else {
        state.currentUser = {
          userId: MOCK_EMPLOYEES[0].id,
          name: MOCK_EMPLOYEES[0].name,
          role: 'employee',
        };
      }
    },
  },
});

export const { switchUser, toggleRole } = sessionSlice.actions;

// ─── Selectors ───────────────────────────────────────────────────────────────

export const selectCurrentUser = (state: { session: SessionState }) =>
  state.session.currentUser;

export const selectUserRole = (state: { session: SessionState }) =>
  state.session.currentUser.role;

export const selectUserId = (state: { session: SessionState }) =>
  state.session.currentUser.userId;

export const selectIsManager = (state: { session: SessionState }) =>
  state.session.currentUser.role === 'manager';

export default sessionSlice.reducer;
