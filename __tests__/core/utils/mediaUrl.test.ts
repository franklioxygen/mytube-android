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

describe('mediaUrl paths', () => {
  const {
    setRuntimeApiBaseUrl,
  } = require('../../../src/core/api/runtimeBaseUrl');
  const {
    getAuthorAvatarUrl,
    getMountVideoUrl,
    getThumbnailUrl,
    getVideoPlaybackUrl,
  } = require('../../../src/core/utils/mediaUrl');
  const HOST = 'http://192.168.0.20:5551';
  const video = { id: 'v1', title: 'Video' };

  beforeEach(() => setRuntimeApiBaseUrl(`${HOST}/api`));

  test.each([
    ['/videos/a b/#1 what?.mp4', '/videos/a%20b/%231%20what%3F.mp4'],
    ['/videos/100%.mp4', '/videos/100%25.mp4'],
    ['/videos/My%20Video.mp4', '/videos/My%2520Video.mp4'],
    ['/videos/\u5f71\u7247.mp4', '/videos/%E5%BD%B1%E7%89%87.mp4'],
    ['videos/a.mp4', '/videos/a.mp4'],
    ['/api/federation/media/r%3A1/media', '/api/federation/media/r%3A1/media'],
  ])('encodes the raw file path %s', (videoPath, expected) => {
    expect(getVideoPlaybackUrl({ ...video, videoPath })).toBe(HOST + expected);
  });

  test('keeps the thumbnail cache-buster as a query', () => {
    expect(
      getThumbnailUrl({ ...video, thumbnailPath: '/images/a b.jpg?t=1700000000' })
    ).toBe(`${HOST}/images/a%20b.jpg?t=1700000000`);
  });

  test('leaves signed URLs untouched', () => {
    const signedUrl = 'https://cdn.example.com/d/a%20b.mp4?sign=x%3D%3D:0';
    expect(getVideoPlaybackUrl({ ...video, signedUrl })).toBe(signedUrl);
    expect(getMountVideoUrl('v1')).toBe(`${HOST}/api/mount-video/v1`);
  });

  test('falls back to the image route for an unsigned cloud thumbnail', () => {
    expect(getThumbnailUrl({ ...video, thumbnailPath: 'cloud:a/b c.jpg' })).toBe(
      `${HOST}/cloud/images/a%2Fb%20c.jpg`
    );
    expect(getThumbnailUrl({ ...video, thumbnailPath: 'cloud:' })).toBe('');
  });

  test('plays mounted files through the streaming route and leaves cloud files unresolved', () => {
    expect(getVideoPlaybackUrl({ ...video, videoPath: 'mount:/nas/a.mp4' })).toBe(
      `${HOST}/api/mount-video/v1`
    );
    expect(getVideoPlaybackUrl({ ...video, videoPath: 'cloud:a.mp4' })).toBe('');
    expect(getVideoPlaybackUrl(video)).toBe('');
  });

  test.each([
    ['/avatars/a b.jpg', `${HOST}/avatars/a%20b.jpg`],
    ['https://cdn.example.com/a.jpg', 'https://cdn.example.com/a.jpg'],
    ['cloud:a.jpg', ''],
    [undefined, ''],
  ])('resolves the author avatar %s', (authorAvatarPath, expected) => {
    expect(getAuthorAvatarUrl({ ...video, authorAvatarPath })).toBe(expected);
  });
});
