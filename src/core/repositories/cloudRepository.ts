/**
 * Cloud repository: signed URL for cloud storage.
 */

import * as cloudEndpoints from '../api/endpoints/cloud';
import type { AppError } from '../api/client';
import { getRuntimeApiBaseUrl } from '../api/runtimeBaseUrl';
import type { CloudSignedUrlResponse, Video } from '../../types';

/**
 * The backend signs one file per request and allows 1000 requests per 15
 * minutes, so a list refresh signs a limited number of new thumbnails.
 */
const MAX_SIGNED_PER_REFRESH = 60;
const SIGN_CONCURRENCY = 6;
/** The list does not wait longer; late results are used by the next refresh. */
const MAX_LIST_WAIT_MS = 3000;

/** Matches the backend's own cache for signed URLs. */
const SIGNED_URL_TTL_MS = 5 * 60 * 1000;
/** Copy kept on the backend, stable until an admin clears its cache. */
const BACKEND_COPY_TTL_MS = 60 * 60 * 1000;

/** `url: null` means the backend has no thumbnail for the file. */
interface CachedThumbnail {
  url: string | null;
  expiresAt: number;
}

const thumbnailCache = new Map<string, CachedThumbnail>();
let runningBatch: Promise<void> | null = null;

function cacheKey(filename: string): string {
  return `${getRuntimeApiBaseUrl()} ${filename}`;
}

function getCached(filename: string): CachedThumbnail | null {
  const cached = thumbnailCache.get(cacheKey(filename));
  if (cached == null) return null;
  if (cached.expiresAt > Date.now()) return cached;
  thumbnailCache.delete(cacheKey(filename));
  return null;
}

/** Filename of a cloud thumbnail that still needs a URL. */
function getUnsignedFilename(video: Video): string | null {
  if (video.signedThumbnailUrl) return null;
  if (!video.thumbnailPath?.startsWith('cloud:')) return null;
  const filename = video.thumbnailPath.slice('cloud:'.length).trim();
  return filename.length > 0 ? filename : null;
}

/**
 * Compatibility hardening:
 * tolerate both `{ success, url }` and envelope-normalized payloads with only `url`.
 */
function getUrlFromResponse(response: unknown): string | null {
  const url = (response as { url?: unknown } | null | undefined)?.url;
  return typeof url === 'string' && url.length > 0 ? url : null;
}

/** Never rejects. Resolves to false if signing more files is pointless now. */
async function signThumbnail(filename: string): Promise<boolean> {
  const key = cacheKey(filename);
  let url: string | null = null;
  try {
    url = getUrlFromResponse(
      await cloudEndpoints.getCloudSignedUrl(filename, 'thumbnail', {
        noRetry: true,
      })
    );
  } catch (e) {
    const { code } = e as AppError;
    if (
      code === 'NETWORK' ||
      code === 'RATE_LIMIT' ||
      code === 'UNAUTHENTICATED' ||
      code === 'FORBIDDEN'
    ) {
      return false;
    }
  }
  const ttl = url?.startsWith('/') ? BACKEND_COPY_TTL_MS : SIGNED_URL_TTL_MS;
  thumbnailCache.set(key, { url, expiresAt: Date.now() + ttl });
  return true;
}

async function signBatch(filenames: string[]): Promise<void> {
  const baseUrl = getRuntimeApiBaseUrl();
  const queue = [...filenames];
  const worker = async () => {
    while (queue.length > 0 && baseUrl === getRuntimeApiBaseUrl()) {
      const canContinue = await signThumbnail(queue.shift() as string);
      if (!canContinue) queue.length = 0;
    }
  };
  await Promise.all(Array.from({ length: SIGN_CONCURRENCY }, worker));
}

function waitAtMost(promise: Promise<void>, ms: number): Promise<void> {
  return new Promise(resolve => {
    const timer = setTimeout(resolve, ms);
    promise.then(() => {
      clearTimeout(timer);
      resolve();
    });
  });
}

function withCachedThumbnail(video: Video): Video {
  const filename = getUnsignedFilename(video);
  const url = filename == null ? null : getCached(filename)?.url;
  return url ? { ...video, signedThumbnailUrl: url } : video;
}

export const CloudRepository = {
  getSignedUrl: (
    filename: string,
    type: 'video' | 'thumbnail' = 'video'
  ): Promise<CloudSignedUrlResponse> =>
    cloudEndpoints.getCloudSignedUrl(filename, type),

  /**
   * Add signed URLs to cloud thumbnails, first videos first. Videos beyond the
   * limits stay unsigned; getThumbnailUrl has a fallback for them.
   */
  signThumbnails: async (videos: Video[]): Promise<Video[]> => {
    const filenames = new Set<string>();
    for (const video of videos) {
      const filename = getUnsignedFilename(video);
      if (filename != null && getCached(filename) == null) {
        filenames.add(filename);
      }
    }
    if (filenames.size > 0) {
      // One batch at a time, so a quick refresh cannot double the load.
      runningBatch ??= signBatch(
        [...filenames].slice(0, MAX_SIGNED_PER_REFRESH)
      ).then(() => {
        runningBatch = null;
      });
      await waitAtMost(runningBatch, MAX_LIST_WAIT_MS);
    }
    return videos.map(withCachedThumbnail);
  },

  signVideoThumbnail: async (video: Video): Promise<Video> => {
    const filename = getUnsignedFilename(video);
    if (filename != null && getCached(filename) == null) {
      await signThumbnail(filename);
    }
    return withCachedThumbnail(video);
  },
};

// Test-only helper.
export function __resetThumbnailCacheForTests(): void {
  thumbnailCache.clear();
  runningBatch = null;
}
