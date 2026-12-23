/**
 * Global in-flight guard for write requests.
 * Uses method + normalized target key to avoid duplicate concurrent writes.
 */

interface InFlightRequest {
  payload: string;
  promise: Promise<unknown>;
}

/** The most recently submitted request per key. */
const inFlightRequests = new Map<string, InFlightRequest>();

function normalizePath(path: string): string {
  const trimmed = path.trim();
  if (!trimmed) return '/';

  const withLeadingSlash = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  const [rawPath, rawQuery = ''] = withLeadingSlash.split('?');
  const normalizedPath = rawPath.replace(/\/{2,}/g, '/').replace(/\/+$/, '') || '/';

  return rawQuery ? `${normalizedPath}?${rawQuery}` : normalizedPath;
}

function normalizeAbsoluteUrl(urlText: string): string {
  const match = urlText
    .trim()
    .match(/^(https?:\/\/[^/?#]+)(\/[^?#]*)?(\?[^#]*)?/i);
  if (!match) return normalizePath(urlText);

  const origin = match[1].replace(/\/+$/, '');
  const path = (match[2] ?? '/').replace(/\/{2,}/g, '/').replace(/\/+$/, '') || '/';
  const query = match[3] ?? '';
  return `${origin}${path}${query}`;
}

function normalizeTarget(target: string): string {
  const trimmed = target.trim();
  if (!trimmed) return '/';
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return normalizeAbsoluteUrl(trimmed);
  }
  return normalizePath(trimmed);
}

export function buildInFlightKey(method: string, target: string): string {
  return `${method.trim().toUpperCase()} ${normalizeTarget(target)}`;
}

/**
 * Run request one at a time per key.
 * - Same payload as the latest pending request: share its promise.
 * - Different payload: run after the pending ones, so writes to one target
 *   reach the backend in the order they were made and the last one wins.
 */
export function withInFlightKey<T>(
  key: string,
  requestFactory: () => Promise<T>,
  payload = ''
): Promise<T> {
  const latest = inFlightRequests.get(key);
  if (latest?.payload === payload) return latest.promise as Promise<T>;

  const run = () => requestFactory();
  const request =
    latest == null ? Promise.resolve().then(run) : latest.promise.then(run, run);
  inFlightRequests.set(key, { payload, promise: request });

  const clear = () => {
    if (inFlightRequests.get(key)?.promise === request) {
      inFlightRequests.delete(key);
    }
  };
  // Not finally(): it returns a second promise whose rejection nobody handles.
  request.then(clear, clear);

  return request;
}

// Test-only helpers.
export function __getInFlightRequestCount(): number {
  return inFlightRequests.size;
}

export function __resetInFlightRequestsForTests(): void {
  inFlightRequests.clear();
}
