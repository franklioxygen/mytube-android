import { getCloudSignedUrl } from '../../../src/core/api/endpoints/cloud';
import {
  CloudRepository,
  __resetThumbnailCacheForTests,
} from '../../../src/core/repositories/cloudRepository';
import type { Video } from '../../../src/types';

jest.mock('../../../src/core/api/endpoints/cloud', () => ({
  getCloudSignedUrl: jest.fn(),
}));

const signMock = getCloudSignedUrl as jest.MockedFunction<
  typeof getCloudSignedUrl
>;

function cloudVideos(count: number): Video[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `v${i}`,
    title: `Video ${i}`,
    thumbnailPath: `cloud:${i}.jpg`,
  })) as Video[];
}

describe('CloudRepository.signThumbnails', () => {
  beforeEach(() => {
    __resetThumbnailCacheForTests();
    signMock.mockReset();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  test('limits requests and concurrency, and continues on the next refresh', async () => {
    let active = 0;
    let maxActive = 0;
    signMock.mockImplementation(async filename => {
      active += 1;
      maxActive = Math.max(maxActive, active);
      await Promise.resolve();
      active -= 1;
      return { success: true, url: `/api/cloud/thumbnail-cache/${filename}` };
    });
    const videos = cloudVideos(100);

    const first = await CloudRepository.signThumbnails(videos);
    expect(signMock).toHaveBeenCalledTimes(60);
    expect(maxActive).toBeLessThanOrEqual(6);
    expect(first[0].signedThumbnailUrl).toBe('/api/cloud/thumbnail-cache/0.jpg');
    expect(first[60].signedThumbnailUrl).toBeUndefined();

    const second = await CloudRepository.signThumbnails(videos);
    expect(signMock).toHaveBeenCalledTimes(100);
    expect(second.every(v => v.signedThumbnailUrl != null)).toBe(true);

    await CloudRepository.signThumbnails(videos);
    expect(signMock).toHaveBeenCalledTimes(100);
  });

  test('remembers a missing thumbnail but stops when rate limited', async () => {
    signMock.mockRejectedValue({ code: 'NOT_FOUND', message: 'missing' });
    await CloudRepository.signThumbnails(cloudVideos(1));
    await CloudRepository.signThumbnails(cloudVideos(1));
    expect(signMock).toHaveBeenCalledTimes(1);

    __resetThumbnailCacheForTests();
    signMock.mockReset();
    signMock.mockRejectedValue({ code: 'RATE_LIMIT', message: 'slow down' });
    const videos = cloudVideos(50);
    await expect(CloudRepository.signThumbnails(videos)).resolves.toEqual(videos);
    expect(signMock).toHaveBeenCalledTimes(6);
  });

  test('returns the list without waiting for slow signing', async () => {
    jest.useFakeTimers();
    signMock.mockReturnValue(new Promise(() => {}));
    const videos = cloudVideos(3);
    const result = CloudRepository.signThumbnails(videos);
    await jest.advanceTimersByTimeAsync(3000);
    await expect(result).resolves.toEqual(videos);
  });

  test('sends nothing for local or already signed thumbnails', async () => {
    const videos = [
      { id: 'a', title: 'A', thumbnailPath: '/images/a.jpg' },
      { id: 'b', title: 'B', thumbnailPath: 'cloud:b.jpg', signedThumbnailUrl: 'https://x/b' },
    ] as Video[];
    await expect(CloudRepository.signThumbnails(videos)).resolves.toEqual(videos);
    expect(signMock).not.toHaveBeenCalled();
  });
});
