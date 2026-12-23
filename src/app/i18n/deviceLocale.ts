import { I18nManager } from 'react-native';

/**
 * Language code of the device, e.g. `zh` for `zh_CN_#Hans`. React Native's Android
 * module reports `Locale.toString()`; other environments may report nothing.
 */
export function getDeviceLanguage(): string | undefined {
  const identifier = I18nManager.getConstants().localeIdentifier;
  return identifier?.split(/[-_]/)[0].toLowerCase() || undefined;
}
