import 'i18next';
import type { en } from './locales/en';

declare module 'i18next' {
  interface CustomTypeOptions {
    // The first entry is the namespace of unprefixed keys (`common`, as in ./index.ts).
    // Listing the others lets a plain `useTranslation()` accept `t('feature:key')`.
    defaultNS: [
      'common',
      'shell',
      'auth',
      'author',
      'bootstrap',
      'collections',
      'downloads',
      'home',
      'instruction',
      'player',
      'search',
      'settings',
      'subscriptions'
    ];
    resources: typeof en;
  }
}
