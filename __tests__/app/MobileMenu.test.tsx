import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import '../../src/app/i18n';
import { MobileMenu } from '../../src/app/components/MobileMenu';

let mockRoute: { name: string; params?: object };
const mockNavigation = {
  navigate: jest.fn(),
  push: jest.fn(),
  getState: () => ({ index: 1, routes: [{ name: 'Home' }, mockRoute] }),
};
jest.mock('@react-navigation/native', () => ({ useNavigation: () => mockNavigation }));

const onClose = jest.fn();
function choose(label: string) {
  render(<MobileMenu visible onClose={onClose} />);
  fireEvent.press(screen.getByText(label));
}

describe('MobileMenu', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRoute = { name: 'Settings' };
  });

  test('closes and opens the chosen screen', () => {
    choose('Downloads');
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(mockNavigation.navigate).toHaveBeenCalledWith('Downloads');
  });

  test('has a labelled close button', () => {
    render(<MobileMenu visible onClose={onClose} />);
    fireEvent.press(screen.getByRole('button', { name: 'Close menu' }));
    expect(onClose).toHaveBeenCalled();
    expect(mockNavigation.navigate).not.toHaveBeenCalled();
  });

  test('opens the author list as a new history entry from an author page', () => {
    mockRoute = { name: 'Author', params: { authorName: 'Ann' } };
    choose('Authors');
    expect(mockNavigation.push).toHaveBeenCalledWith('Author');
    expect(mockNavigation.navigate).not.toHaveBeenCalled();
  });

  test('does not stack a second author list', () => {
    mockRoute = { name: 'Author' };
    choose('Authors');
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(mockNavigation.push).not.toHaveBeenCalled();
  });
});
