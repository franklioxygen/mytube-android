/**
 * Provider composition: QueryClient → Auth → Theme → Language → Snackbar → children.
 * Plan Phase 1.2.
 */

import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, useAuth } from '../../core/auth/AuthContext';
import { useSettingsQuery } from '../../core/repositories';
import { SnackbarProvider } from './SnackbarProvider';
import { LanguageProvider } from './LanguageProvider';
import { SidebarProvider } from '../../features/home/context/SidebarContext';
import { AppErrorBoundary } from '../components/AppErrorBoundary';
import { AppThemeProvider, type ThemeMode } from '../theme';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Transport-layer retry policy is centralized in api/client.ts.
      // Keep React Query retries disabled by default to avoid duplicate retry stacks.
      retry: false,
      staleTime: 60 * 1000,
    },
  },
});

function normalizeThemeMode(mode: unknown): ThemeMode {
  if (mode === 'light' || mode === 'dark' || mode === 'system') return mode;
  return 'system';
}

function SettingsThemeProvider({ children }: { children: React.ReactNode }) {
  const { loading, loginRequired, hasValidSession } = useAuth();
  const canLoadSettingsTheme = !loading && (!loginRequired || hasValidSession);

  const settingsQuery = useSettingsQuery({ enabled: canLoadSettingsTheme });

  return (
    <AppThemeProvider mode={normalizeThemeMode(settingsQuery.data?.theme)}>
      {children}
    </AppThemeProvider>
  );
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <AppErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <SettingsThemeProvider>
            <LanguageProvider>
              <SidebarProvider>
                <SnackbarProvider>{children}</SnackbarProvider>
              </SidebarProvider>
            </LanguageProvider>
          </SettingsThemeProvider>
        </AuthProvider>
      </QueryClientProvider>
    </AppErrorBoundary>
  );
}

export { queryClient };
