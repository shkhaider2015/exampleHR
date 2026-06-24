import React, { ReactElement } from 'react';
import { render, RenderOptions } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import optimisticReducer from '@/store/slices/optimisticSlice';
import sessionReducer from '@/store/slices/sessionSlice';
import uiReducer from '@/store/slices/uiSlice';
import { AppStore } from '@/store';

const createTestStore = () => configureStore({
  reducer: {
    optimistic: optimisticReducer,
    session: sessionReducer,
    ui: uiReducer,
  },
});

const createTestQueryClient = () => new QueryClient({
  defaultOptions: {
    queries: {
      retry: false, // Turn off retries for tests
    },
  },
});

export function AppWrapper({ children, store = createTestStore() }: { children: React.ReactNode, store?: AppStore }) {
  const queryClient = createTestQueryClient();
  return (
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        {children}
      </QueryClientProvider>
    </Provider>
  );
}

export function renderWithProviders(
  ui: ReactElement,
  {
    preloadedState = {},
    store = createTestStore(),
    ...renderOptions
  }: ExtendedRenderOptions = {}
) {
  function Wrapper({ children }: { children: React.ReactNode }) {
    return <AppWrapper store={store}>{children}</AppWrapper>;
  }
  return { store, ...render(ui, { wrapper: Wrapper, ...renderOptions }) };
}

type ExtendedRenderOptions = RenderOptions & {
  preloadedState?: any;
  store?: AppStore;
};
