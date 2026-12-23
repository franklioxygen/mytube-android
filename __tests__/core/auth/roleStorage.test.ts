import { getStoredRole, setStoredRole } from '../../../src/core/auth/roleStorage';

const mockValues = new Map<string, string>();
jest.mock('react-native-mmkv', () => ({
  createMMKV: () => ({
    getString: (key: string) => mockValues.get(key),
    set: (key: string, value: string) => mockValues.set(key, value),
    remove: (key: string) => mockValues.delete(key),
  }),
}));

test('stores a role, clears it, and ignores a value it does not know', () => {
  setStoredRole('visitor');
  expect(getStoredRole()).toBe('visitor');
  setStoredRole(null);
  expect(getStoredRole()).toBeNull();
  expect(mockValues.size).toBe(0);

  mockValues.set('auth.role', 'superuser');
  expect(getStoredRole()).toBeNull();
});
