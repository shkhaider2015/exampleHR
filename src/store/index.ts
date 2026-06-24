/**
 * Redux Store Configuration
 *
 * Combines all slices and configures the store.
 * Exports typed hooks for use throughout the application.
 */

import { configureStore } from '@reduxjs/toolkit';
import optimisticReducer from './slices/optimisticSlice';
import uiReducer from './slices/uiSlice';
import sessionReducer from './slices/sessionSlice';

export const makeStore = () =>
  configureStore({
    reducer: {
      optimistic: optimisticReducer,
      ui: uiReducer,
      session: sessionReducer,
    },
    devTools: process.env.NODE_ENV === 'development',
  });

// Infer the type of makeStore
export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore['getState']>;
export type AppDispatch = AppStore['dispatch'];
