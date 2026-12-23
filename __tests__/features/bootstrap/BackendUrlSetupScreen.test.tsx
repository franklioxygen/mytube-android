import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { BackendUrlSetupScreen } from '../../../src/features/bootstrap/screens/BackendUrlSetupScreen';

const globals = globalThis as { __DEV__?: boolean };
const originalDev = globals.__DEV__;

describe('BackendUrlSetupScreen in release builds', () => {
  const onSave = jest.fn();
  const fetchSpy = jest.spyOn(globalThis, 'fetch');

  beforeEach(() => {
    globals.__DEV__ = false;
    onSave.mockClear();
    fetchSpy.mockReset();
    fetchSpy.mockResolvedValue({ ok: true, status: 200 } as Response);
  });

  afterEach(() => {
    globals.__DEV__ = originalDev;
  });

  function enterUrl(url: string) {
    render(<BackendUrlSetupScreen suggestedUrl="" onSave={onSave} />);
    fireEvent.changeText(
      screen.getByPlaceholderText('https://example.com/api'),
      url
    );
  }

  test('tests and saves a LAN HTTP URL', async () => {
    enterUrl('http://192.168.0.20:5551');

    fireEvent.press(screen.getByText('Test'));
    expect(await screen.findByText(/Server reachable!/)).toBeTruthy();
    expect(fetchSpy).toHaveBeenCalledWith(
      'http://192.168.0.20:5551/api/settings/password-enabled',
      expect.anything()
    );

    fireEvent.press(screen.getByText('Save and Continue'));
    expect(onSave).toHaveBeenCalledWith('http://192.168.0.20:5551/api');
  });

  test('asks for HTTPS instead of contacting a public HTTP URL', () => {
    enterUrl('http://mytube.example.com');

    fireEvent.press(screen.getByText('Test'));
    fireEvent.press(screen.getByText('Save and Continue'));

    expect(screen.getByText(/Use https:\/\/ for this address/)).toBeTruthy();
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(onSave).not.toHaveBeenCalled();
  });
});
