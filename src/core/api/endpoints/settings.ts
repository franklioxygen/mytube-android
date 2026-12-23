/**
 * Settings and system endpoints per 01-api-overview.md.
 */

import { apiGet, apiPatch } from '../client';
import { buildInFlightKey } from '../inFlight';
import { SettingsSchema, parseWithSchema } from '../schemas';
import type { Settings, SystemVersion } from '../../../types';

export async function getSettings(): Promise<Settings> {
  const raw = await apiGet<Settings>('/settings');
  return parseWithSchema(SettingsSchema, raw, 'getSettings');
}

export async function updateSettings(
  payload: Partial<Settings>
): Promise<{ success: boolean; settings: Settings }> {
  const path = '/settings';
  const raw = await apiPatch<{ success: boolean; settings: Settings }>(
    path,
    payload,
    buildInFlightKey('PATCH', path)
  );
  return {
    success: raw.success,
    // The write succeeded, so a response without the settings is not an error.
    settings: parseWithSchema(
      SettingsSchema,
      raw.settings ?? {},
      'updateSettings'
    ),
  };
}

export function getSystemVersion(): Promise<SystemVersion> {
  return apiGet<SystemVersion>('/system/version');
}
