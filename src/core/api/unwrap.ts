/**
 * Normalize backend response: unwrap { success: true, data: T } to T.
 * Per 03-data-models.md.
 */

import { parseApiError } from './errors';

export type RawApiResult<T> =
  | T
  | { success: true; data: T; message?: string }
  | { success: false; error?: string; message?: string };

/**
 * Throws AppError on a `{ success: false }` body. The backend usually sends
 * those with a 4xx/5xx status, but some routes answer 200, optionally with the
 * real status in the body (04-error-handling.md 2.3).
 */
export function unwrap<T>(raw: RawApiResult<T>, httpStatus = 200): T {
  if (raw && typeof raw === 'object' && 'success' in raw) {
    const { success } = raw as { success: unknown };
    if (success === false) throw parseApiError(httpStatus, raw);
    if (success === true && 'data' in raw) return (raw as { data: T }).data;
  }
  return raw as T;
}
