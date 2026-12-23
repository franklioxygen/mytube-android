import type { InternalAxiosRequestConfig } from 'axios';
import { api } from '../../../src/core/api/client';
import {
  probeSettings,
  verifyAdminPassword,
  verifyVisitorPassword,
} from '../../../src/core/api/endpoints/auth';
import {
  CollectionRepository,
  DownloadRepository,
  SettingsRepository,
  SubscriptionRepository,
  VideoRepository,
} from '../../../src/core/repositories';

const originalAdapter = api.defaults.adapter;
let requests: [string | undefined, string | undefined, unknown][];
let reply: unknown;

beforeEach(() => {
  requests = [];
  api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    const body = config.data == null ? undefined : JSON.parse(config.data);
    requests.push([config.method, config.url, body]);
    return { status: 200, statusText: '', data: reply, headers: {}, config };
  };
});

afterEach(() => {
  api.defaults.adapter = originalAdapter;
});

test('collection requests', async () => {
  reply = { success: true };
  await CollectionRepository.createCollection('Mix');
  await CollectionRepository.createCollection('Mix', 'v1');
  await CollectionRepository.updateCollection('c1', { videoId: 'v1', action: 'remove' });
  await CollectionRepository.deleteCollection('c1', false);
  await CollectionRepository.deleteCollection('c1', true);
  expect(requests).toEqual([
    ['post', '/collections', { name: 'Mix' }],
    ['post', '/collections', { name: 'Mix', videoId: 'v1' }],
    ['put', '/collections/c1', { videoId: 'v1', action: 'remove' }],
    ['delete', '/collections/c1?deleteVideos=false', undefined],
    ['delete', '/collections/c1?deleteVideos=true', undefined],
  ]);
});

test('video requests', async () => {
  reply = { success: true };
  await VideoRepository.getAuthorChannelUrl('https://e.com/?a=1&b=2');
  await VideoRepository.getVideoComments('v1');
  await VideoRepository.postVideoView('v1');
  await VideoRepository.putVideoProgress('v1', 42);
  await VideoRepository.postVideoRate('v1', 4);
  await VideoRepository.putVideo('v1', { tags: ['a'] });
  await VideoRepository.deleteVideo('v1');
  expect(requests).toEqual([
    [
      'get',
      '/videos/author-channel-url?sourceUrl=https%3A%2F%2Fe.com%2F%3Fa%3D1%26b%3D2',
      undefined,
    ],
    ['get', '/videos/v1/comments', undefined],
    ['post', '/videos/v1/view', undefined],
    ['put', '/videos/v1/progress', { progress: 42 }],
    ['post', '/videos/v1/rate', { rating: 4 }],
    ['put', '/videos/v1', { tags: ['a'] }],
    ['delete', '/videos/v1', undefined],
  ]);
});

test('settings are written as a patch, and a reply without them is accepted', async () => {
  reply = { success: true };
  await expect(SettingsRepository.updateSettings({ language: 'es' })).resolves.toEqual({
    success: true,
    settings: {},
  });
  expect(requests).toEqual([['patch', '/settings', { language: 'es' }]]);
});

test('an HTML page instead of a list is an error', async () => {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  reply = '<html></html>';
  await expect(DownloadRepository.getDownloadHistory()).rejects.toMatchObject({
    code: 'SERVER',
    message: 'Unexpected response from the server (getDownloadHistory)',
  });
  await expect(SubscriptionRepository.getTasks()).rejects.toMatchObject({ code: 'SERVER' });
  await expect(VideoRepository.getVideos()).rejects.toMatchObject({ code: 'SERVER' });
  warn.mockRestore();
});

test('each role logs in at its own endpoint', async () => {
  reply = { success: true, role: 'admin' };
  await verifyAdminPassword('a');
  reply = { success: true, role: 'visitor' };
  await verifyVisitorPassword('v');
  expect(requests).toEqual([
    ['post', '/settings/verify-admin-password', { password: 'a' }],
    ['post', '/settings/verify-visitor-password', { password: 'v' }],
  ]);
});

test('a page from a captive portal does not pass as a valid session', async () => {
  reply = '<html></html>';
  await expect(probeSettings()).rejects.toMatchObject({ code: 'SERVER', recoverable: false });
  reply = { websiteName: 'MyTube' };
  await expect(probeSettings()).resolves.toEqual(reply);
});
