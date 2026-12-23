import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import '../../src/app/i18n';
import { AppTopBar } from '../../src/app/components/AppTopBar';

const mockNavigation = { navigate: jest.fn(), popTo: jest.fn() };
jest.mock('@react-navigation/native', () => ({ useNavigation: () => mockNavigation }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('react-native-vector-icons/MaterialIcons', () => 'MaterialIcons');
jest.mock('../../src/app/components/MobileMenu', () => ({ MobileMenu: () => null }));

let mockSettingsName: string | undefined;
let mockAuthName: string | undefined;
jest.mock('../../src/core/repositories', () => ({
  useSettingsQuery: () => ({ data: { websiteName: mockSettingsName } }),
}));
jest.mock('../../src/core/auth/AuthContext', () => ({
  useAuth: () => ({ passwordEnabled: { websiteName: mockAuthName } }),
}));

describe('AppTopBar', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSettingsName = undefined;
    mockAuthName = undefined;
  });

  test('searches for the trimmed text and clears the input', () => {
    render(<AppTopBar />);
    const input = screen.getByPlaceholderText('Search videos');
    fireEvent.changeText(input, '   ');
    fireEvent(input, 'submitEditing');
    expect(mockNavigation.navigate).not.toHaveBeenCalled();

    fireEvent.changeText(input, ' cats ');
    fireEvent.press(screen.getByLabelText('Search'));
    expect(mockNavigation.navigate).toHaveBeenCalledWith('Search', { query: 'cats' });
    expect(input.props.value).toBe('');
  });

  test('the logo returns to the open home screen instead of stacking another', () => {
    render(<AppTopBar />);
    fireEvent.press(screen.getByLabelText('Go to home'));
    expect(mockNavigation.popTo).toHaveBeenCalledWith('Home');
    expect(mockNavigation.navigate).not.toHaveBeenCalled();
  });

  test('prefers the name from the settings over the one known before login', () => {
    mockAuthName = 'Login name';
    render(<AppTopBar />);
    expect(screen.getByText('Login name')).toBeTruthy();
    expect(screen.getByText('Powered by MyTube')).toBeTruthy();

    mockSettingsName = ' Family videos ';
    screen.rerender(<AppTopBar />);
    expect(screen.getByText('Family videos')).toBeTruthy();
  });

  test('falls back to MyTube, without the credit line', () => {
    mockSettingsName = '  ';
    render(<AppTopBar />);
    expect(screen.getByText('MyTube')).toBeTruthy();
    expect(screen.queryByText('Powered by MyTube')).toBeNull();
  });
});
