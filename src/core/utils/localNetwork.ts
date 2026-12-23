/**
 * Decides which hosts count as "on the local network", where cleartext HTTP is
 * acceptable. Android's network security config cannot express IP ranges, so
 * release builds permit cleartext there and rely on this check instead.
 */

const LOCAL_SUFFIXES = [
  '.local',
  '.lan',
  '.home',
  '.internal',
  '.localdomain',
  '.localhost',
  '.home.arpa',
];

/** Host of an absolute http(s) URL, lowercased, without credentials or port. */
function getUrlHost(url: string): string {
  // OkHttp ends the authority at a backslash too, so it must not reach the host.
  const authority = url.match(/^https?:\/\/([^/?#\\]*)/i)?.[1] ?? '';
  const hostAndPort = authority.slice(authority.lastIndexOf('@') + 1);
  const host = hostAndPort.match(/^(\[[^\]]*\]|[^:]*)(?::\d*)?$/)?.[1] ?? '';
  return host.toLowerCase().replace(/\.$/, '');
}

function isLocalIpv4(host: string): boolean {
  const match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!match) return false;
  const [a, b, c, d] = match.slice(1).map(Number);
  if ([a, b, c, d].some(octet => octet > 255)) return false;
  return (
    a === 10 ||
    a === 127 ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 169 && b === 254) ||
    (a === 100 && b >= 64 && b <= 127) // 100.64.0.0/10: Tailscale and similar VPNs
  );
}

function isLocalIpv6(address: string): boolean {
  return (
    address === '::1' ||
    /^f[cd][0-9a-f]{2}:/.test(address) || // fc00::/7
    /^fe[89ab][0-9a-f]:/.test(address) // fe80::/10
  );
}

function isLocalHostname(host: string): boolean {
  // Starting with a letter rules out numeric spellings of public IP addresses.
  if (!/^[a-z][a-z0-9._-]*$/.test(host)) return false;
  return !host.includes('.') || LOCAL_SUFFIXES.some(s => host.endsWith(s));
}

export function isLocalNetworkUrl(url: string): boolean {
  const host = getUrlHost(url);
  if (host.startsWith('[')) return isLocalIpv6(host.slice(1, -1));
  return isLocalIpv4(host) || isLocalHostname(host);
}
