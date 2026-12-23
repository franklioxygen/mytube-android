import { createKeyValueStorage } from '../../../src/core/storage/keyValueStorage';

const mockCreateMMKV = jest.fn();
jest.mock('react-native-mmkv', () => ({
  createMMKV: (config: unknown) => mockCreateMMKV(config),
}));

describe('createKeyValueStorage', () => {
  test('removes keys through the MMKV v4 API', () => {
    const mmkv = { getString: jest.fn(() => 'v'), set: jest.fn(), remove: jest.fn() };
    mockCreateMMKV.mockReturnValue(mmkv);
    const storage = createKeyValueStorage('test');

    storage.set('k', 'v');
    expect(storage.getString('k')).toBe('v');
    storage.remove('k');

    expect(mockCreateMMKV).toHaveBeenCalledWith({ id: 'test' });
    expect(mmkv.set).toHaveBeenCalledWith('k', 'v');
    expect(mmkv.remove).toHaveBeenCalledWith('k');
  });

  test('warns and keeps values in memory when MMKV cannot start', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockCreateMMKV.mockImplementation(() => {
      throw new Error('native module missing');
    });
    const storage = createKeyValueStorage('test');
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('[storage:test]'),
      'native module missing'
    );

    storage.set('k', 'v');
    expect(storage.getString('k')).toBe('v');
    storage.remove('k');
    expect(storage.getString('k')).toBeUndefined();
    warn.mockRestore();
  });
});
