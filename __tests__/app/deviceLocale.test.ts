import { I18nManager } from 'react-native';
import { getDeviceLanguage } from '../../src/app/i18n/deviceLocale';

describe('getDeviceLanguage', () => {
  afterEach(() => jest.restoreAllMocks());

  test.each([
    ['zh_CN_#Hans', 'zh'],
    ['es-MX', 'es'],
    ['en', 'en'],
    ['', undefined],
    [undefined, undefined],
  ])('reads %s as %s', (localeIdentifier, expected) => {
    jest.spyOn(I18nManager, 'getConstants').mockReturnValue({
      isRTL: false,
      doLeftAndRightSwapInRTL: true,
      localeIdentifier,
    });
    expect(getDeviceLanguage()).toBe(expected);
  });
});
