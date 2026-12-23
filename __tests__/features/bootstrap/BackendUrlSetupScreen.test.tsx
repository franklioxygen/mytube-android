import React from 'react';
import { Alert, StyleSheet } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import '../../../src/app/i18n';
import { BackendUrlSetupScreen } from '../../../src/features/bootstrap/screens/BackendUrlSetupScreen';

const globals = globalThis as { __DEV__?: boolean };
const originalDev = globals.__DEV__;

function respond(status: number, body: string): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: () => Promise.resolve(body),
  } as Response;
}

const myTubeResponse = () => respond(200, JSON.stringify({ enabled: true }));

describe('BackendUrlSetupScreen in release builds', () => {
  const onSave = jest.fn();
  const fetchSpy = jest.spyOn(globalThis, 'fetch');
  const alertSpy = jest.spyOn(Alert, 'alert');

  beforeEach(() => {
    // findBy and waitFor then count fake time, not the speed of the machine.
    jest.useFakeTimers();
    globals.__DEV__ = false;
    onSave.mockClear();
    fetchSpy.mockReset();
    fetchSpy.mockResolvedValue(myTubeResponse());
    alertSpy.mockReset();
  });

  afterEach(() => {
    globals.__DEV__ = originalDev;
    jest.useRealTimers();
  });

  function changeUrl(url: string) {
    fireEvent.changeText(
      screen.getByPlaceholderText('https://example.com/api'),
      url
    );
  }

  function enterUrl(url: string) {
    render(
      <SafeAreaInsetsContext.Provider value={{ top: 24, bottom: 0, left: 0, right: 0 }}>
        <BackendUrlSetupScreen suggestedUrl="" onSave={onSave} />
      </SafeAreaInsetsContext.Provider>
    );
    changeUrl(url);
  }

  test('keeps clear of the status bar', () => {
    enterUrl('');
    expect(StyleSheet.flatten(screen.root.props.style).paddingTop).toBe(24);
  });

  test('tests a LAN HTTP URL and warns before saving it', async () => {
    enterUrl('http://192.168.0.20:5551');

    fireEvent.press(screen.getByText('Test'));
    expect(await screen.findByText(/Server reachable!/)).toBeTruthy();
    expect(fetchSpy).toHaveBeenCalledWith(
      'http://192.168.0.20:5551/api/settings/password-enabled',
      expect.anything()
    );

    fireEvent.press(screen.getByText('Save and Continue'));
    expect(alertSpy).toHaveBeenCalledTimes(1);
    expect(onSave).not.toHaveBeenCalled();

    const buttons = alertSpy.mock.calls[0][2];
    buttons?.find(button => button.text === 'Save anyway')?.onPress?.();
    expect(onSave).toHaveBeenCalledWith('http://192.168.0.20:5551/api');
  });

  test('saves an HTTPS URL without a warning', () => {
    enterUrl('https://mytube.example.com');
    fireEvent.press(screen.getByText('Save and Continue'));
    expect(alertSpy).not.toHaveBeenCalled();
    expect(onSave).toHaveBeenCalledWith('https://mytube.example.com/api');
  });

  test('asks for HTTPS instead of contacting a public HTTP URL', () => {
    enterUrl('http://mytube.example.com');

    fireEvent.press(screen.getByText('Test'));
    fireEvent.press(screen.getByText('Save and Continue'));

    expect(screen.getByText(/Use https:\/\/ for this address/)).toBeTruthy();
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(alertSpy).not.toHaveBeenCalled();
    expect(onSave).not.toHaveBeenCalled();
  });

  test('ignores the result of a test for an address that was edited since', async () => {
    let finishOldTest: (res: Response) => void = () => {};
    fetchSpy.mockReturnValueOnce(
      new Promise(resolve => {
        finishOldTest = resolve;
      })
    );
    enterUrl('https://old.example.com');
    fireEvent.press(screen.getByText('Test'));

    changeUrl('https://new.example.com');
    expect(fetchSpy.mock.calls[0][1]?.signal?.aborted).toBe(true);
    await act(async () => finishOldTest(myTubeResponse()));

    expect(screen.queryByText(/Server reachable!/)).toBeNull();
    expect(screen.getByText('Test')).toBeTruthy();
  });

  test('reports a timeout as a timeout', async () => {
    fetchSpy.mockImplementationOnce(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () =>
            reject(new Error('Aborted'))
          );
        })
    );
    enterUrl('https://slow.example.com');
    fireEvent.press(screen.getByText('Test'));
    await act(async () => {
      jest.advanceTimersByTime(8000);
    });
    expect(screen.getByText(/Timed out/)).toBeTruthy();
  });

  test.each([
    [respond(200, '<html>Router login</html>'), /not as a MyTube server/],
    [respond(200, '{"ok":true}'), /not as a MyTube server/],
    [respond(403, ''), /HTTP 403/],
  ])('does not accept other sites as a backend (%#)', async (res, message) => {
    fetchSpy.mockResolvedValueOnce(res);
    enterUrl('https://other.example.com');
    fireEvent.press(screen.getByText('Test'));
    expect(await screen.findByText(message)).toBeTruthy();
  });
});
