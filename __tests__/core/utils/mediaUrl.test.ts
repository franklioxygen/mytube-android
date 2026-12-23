describe('mediaUrl mixed-content policy', () => {
  afterEach(() => {
    jest.resetModules();
    delete (globalThis as { __DEV__?: boolean }).__DEV__;
  });

  test('rejects cleartext signed playback URL when host base is HTTPS', () => {
    (globalThis as { __DEV__?: boolean }).__DEV__ = false;

    jest.isolateModules(() => {
      const { setRuntimeApiBaseUrl } = require('../../../src/core/api/runtimeBaseUrl');
      const { getVideoPlaybackUrl } = require('../../../src/core/utils/mediaUrl');
      setRuntimeApiBaseUrl('https://your-backend.example.com/api');
      const url = getVideoPlaybackUrl({
        id: 'v1',
        title: 'Video',
        signedUrl: 'http://insecure.example.com/video.mp4',
      });
      expect(url).toBe('');
    });
  });

  test('rejects cleartext signed playback URL with uppercase scheme', () => {
    (globalThis as { __DEV__?: boolean }).__DEV__ = false;

    jest.isolateModules(() => {
      const { setRuntimeApiBaseUrl } = require('../../../src/core/api/runtimeBaseUrl');
      const { getVideoPlaybackUrl } = require('../../../src/core/utils/mediaUrl');
      setRuntimeApiBaseUrl('https://your-backend.example.com/api');
      const url = getVideoPlaybackUrl({
        id: 'v1',
        title: 'Video',
        signedUrl: 'HTTP://insecure.example.com/video.mp4',
      });
      expect(url).toBe('');
    });
  });

  test('with a LAN HTTP backend, allows LAN media but not public cleartext', () => {
    (globalThis as { __DEV__?: boolean }).__DEV__ = false;

    jest.isolateModules(() => {
      const { setRuntimeApiBaseUrl } = require('../../../src/core/api/runtimeBaseUrl');
      const { getThumbnailUrl, getVideoPlaybackUrl } = require('../../../src/core/utils/mediaUrl');
      setRuntimeApiBaseUrl('http://192.168.0.20:5551/api');
      const video = { id: 'v1', title: 'Video' };

      expect(getVideoPlaybackUrl({ ...video, videoPath: '/videos/a.mp4' })).toBe(
        'http://192.168.0.20:5551/videos/a.mp4'
      );
      expect(
        getVideoPlaybackUrl({ ...video, signedUrl: 'http://192.168.0.30/a.mp4' })
      ).toBe('http://192.168.0.30/a.mp4');
      expect(
        getThumbnailUrl({ ...video, thumbnailUrl: 'https://cdn.example.com/a.jpg' })
      ).toBe('https://cdn.example.com/a.jpg');
      expect(
        getThumbnailUrl({ ...video, thumbnailUrl: 'http://cdn.example.com/a.jpg' })
      ).toBe('');
    });
  });

  test('builds cloud redirect fallback URL', () => {
    (globalThis as { __DEV__?: boolean }).__DEV__ = false;

    jest.isolateModules(() => {
      const { setRuntimeApiBaseUrl } = require('../../../src/core/api/runtimeBaseUrl');
      const { getCloudVideoRedirectUrl } = require('../../../src/core/utils/mediaUrl');
      setRuntimeApiBaseUrl('https://your-backend.example.com/api');
      const url = getCloudVideoRedirectUrl('folder/video 1.mp4');
      expect(url).toBe(
        'https://your-backend.example.com/cloud/videos/folder%2Fvideo%201.mp4'
      );
    });
  });
});
