import { isLocalNetworkUrl } from '../../../src/core/utils/localNetwork';

describe('isLocalNetworkUrl', () => {
  test.each([
    'http://192.168.0.20:5551/api',
    'HTTP://192.168.0.20',
    'http://10.0.2.2:5551/api',
    'http://172.16.0.1',
    'http://172.31.255.255',
    'http://127.0.0.1:5551',
    'http://169.254.10.1',
    'http://100.64.0.1:5551',
    'http://100.127.255.255:5551',
    'http://[::1]:5551/api',
    'http://[fd12:3456::1]:5551',
    'http://[FE80::1]',
    'http://nas:5551/api',
    'http://my_nas',
    'http://mytube.local:5551/api',
    'http://mytube.lan./api',
    'http://nas.home.arpa',
    'http://user:pass@192.168.0.20:5551',
  ])('accepts %s', url => {
    expect(isLocalNetworkUrl(url)).toBe(true);
  });

  test.each([
    'http://mytube.example.com/api',
    'http://8.8.8.8:5551',
    'http://172.15.0.1',
    'http://172.32.0.1',
    'http://192.169.0.1',
    'http://100.63.255.255',
    'http://100.128.0.1',
    'http://10.0.0.256',
    'http://[2001:db8::1]:5551',
    'http://[fc::1]',
    // Look local at a glance, but resolve to public hosts.
    'http://192.168.0.20.example.com',
    'http://local.example.com',
    'http://mylan.com/nas.lan',
    'http://example.com?host=nas.lan',
    'http://example.com#nas.lan',
    'http://192.168.0.20@example.com',
    'http://192.168.0.20:80@example.com',
    'http://example.com\\@192.168.0.20',
    'http://example.com\\.lan',
    // Numeric spellings of 8.8.8.8.
    'http://134744072',
    'http://0x08080808',
    'http://',
    'not-a-url',
  ])('rejects %s', url => {
    expect(isLocalNetworkUrl(url)).toBe(false);
  });
});
