import type { en } from './locales/en';

/** The same keys as the English module; a missing or unknown key fails tsc. */
export type Translation<English> = { readonly [Key in keyof English]: string };

export type LocaleResources = {
  readonly [Feature in keyof typeof en]: Translation<(typeof en)[Feature]>;
};
