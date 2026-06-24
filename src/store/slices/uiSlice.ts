/**
 * UI State — Redux Slice
 *
 * Manages transient UI state that needs global coordination:
 * - Toast notifications queue
 * - Modal visibility
 * - Reconciliation alerts
 */

import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import type { Toast, ReconciliationAlert } from '@/types/domain';

interface UIState {
  toasts: Toast[];
  reconciliationAlerts: ReconciliationAlert[];
  isSidebarOpen: boolean;
  activeModal: string | null;
}

const initialState: UIState = {
  toasts: [],
  reconciliationAlerts: [],
  isSidebarOpen: true,
  activeModal: null,
};

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    // ─── Toasts ────────────────────────────────────────────────────────
    addToast(state, action: PayloadAction<Toast>) {
      state.toasts.push(action.payload);
    },

    removeToast(state, action: PayloadAction<string>) {
      state.toasts = state.toasts.filter((t) => t.id !== action.payload);
    },

    clearAllToasts(state) {
      state.toasts = [];
    },

    // ─── Reconciliation Alerts ─────────────────────────────────────────
    addReconciliationAlert(state, action: PayloadAction<ReconciliationAlert>) {
      // Don't duplicate alerts for the same balance cell
      const existing = state.reconciliationAlerts.find(
        (a) =>
          a.employeeId === action.payload.employeeId &&
          a.locationId === action.payload.locationId &&
          !a.dismissed
      );
      if (!existing) {
        state.reconciliationAlerts.push(action.payload);
      }
    },

    dismissReconciliationAlert(state, action: PayloadAction<string>) {
      const alert = state.reconciliationAlerts.find(
        (a) => a.id === action.payload
      );
      if (alert) {
        alert.dismissed = true;
      }
    },

    clearDismissedAlerts(state) {
      state.reconciliationAlerts = state.reconciliationAlerts.filter(
        (a) => !a.dismissed
      );
    },

    // ─── UI State ──────────────────────────────────────────────────────
    toggleSidebar(state) {
      state.isSidebarOpen = !state.isSidebarOpen;
    },

    setActiveModal(state, action: PayloadAction<string | null>) {
      state.activeModal = action.payload;
    },
  },
});

export const {
  addToast,
  removeToast,
  clearAllToasts,
  addReconciliationAlert,
  dismissReconciliationAlert,
  clearDismissedAlerts,
  toggleSidebar,
  setActiveModal,
} = uiSlice.actions;

// ─── Selectors ───────────────────────────────────────────────────────────────

export const selectToasts = (state: { ui: UIState }) => state.ui.toasts;

export const selectActiveAlerts = (state: { ui: UIState }) =>
  state.ui.reconciliationAlerts.filter((a) => !a.dismissed);

export const selectIsSidebarOpen = (state: { ui: UIState }) =>
  state.ui.isSidebarOpen;

export const selectActiveModal = (state: { ui: UIState }) =>
  state.ui.activeModal;

export default uiSlice.reducer;
