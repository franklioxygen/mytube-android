import { i18n } from '../../app/i18n';
import { API_BASE_URL, isBlockedCleartextUrl } from '../utils/env';

let runtimeApiBaseUrl = API_BASE_URL;

export function getRuntimeApiBaseUrl(): string {
  return runtimeApiBaseUrl;
}

export function setRuntimeApiBaseUrl(url: string): void {
  runtimeApiBaseUrl = url;
}

export function getRuntimeHostBase(): string {
  return runtimeApiBaseUrl.replace(/\/api\/?$/, '') || 'http://10.0.2.2:5551';
}

/**
 * The single check for every URL the app is about to load. Rejects cleartext
 * HTTP beyond the local network (release builds), and any cleartext URL when
 * the backend itself uses HTTPS.
 *
 * It sees only the URL a request starts with. Redirects are followed natively,
 * so one that leads to http:// is not caught; see documents/setup.md.
 */
export function isOutboundUrlAllowed(
  url: string,
  backendUrl: string = runtimeApiBaseUrl
): boolean {
  if (isBlockedCleartextUrl(url)) return false;
  return !(/^https:/i.test(backendUrl) && /^http:/i.test(url));
}

export function assertOutboundUrlAllowed(
  url: string,
  backendUrl?: string
): void {
  if (!isOutboundUrlAllowed(url, backendUrl)) {
    throw new Error(i18n.t('errorCleartextBlocked'));
  }
}
