import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react-native';
import '../../../src/app/i18n';
import { InstructionScreen } from '../../../src/features/instruction/screens/InstructionScreen';

const mockGetSystemVersion = jest.fn();
jest.mock('../../../src/core/repositories', () => ({
  SettingsRepository: { getSystemVersion: () => mockGetSystemVersion() },
  settingsQueryKeys: { systemVersion: ['version'] },
}));

let client: QueryClient;

function renderScreen() {
  render(
    <QueryClientProvider client={client}>
      <InstructionScreen />
    </QueryClientProvider>
  );
}

describe('InstructionScreen', () => {
  beforeEach(() => {
    // findBy and waitFor then count fake time, not the speed of the machine.
    jest.useFakeTimers();
    client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
  });

  afterEach(() => {
    screen.unmount();
    client.clear();
    jest.useRealTimers();
  });

  test('shows the server version', async () => {
    mockGetSystemVersion.mockResolvedValue({ currentVersion: '1.2.3' });
    renderScreen();
    expect(await screen.findByText('Server: 1.2.3')).toBeTruthy();
  });

  test('keeps the help text when the version request fails', async () => {
    mockGetSystemVersion.mockRejectedValue(new Error('offline'));
    renderScreen();
    await waitFor(() => expect(client.getQueryState(['version'])?.status).toBe('error'));
    expect(screen.getByText('Help')).toBeTruthy();
    expect(screen.queryByText(/^Server:/)).toBeNull();
  });
});
