/**
 * Media URL resolution per 01-api-overview.md.
 * - Prefer signedUrl when present.
 * - cloud: path -> use /api/cloud/signed-url (caller or CloudRepository fetches URL).
 * - mount: path -> use /api/mount-video/:id (streaming URL below).
 * - Local path -> host + path.
 */

import { getRuntimeHostBase, isOutboundUrlAllowed } from '../api/runtimeBaseUrl';
import type { Video } from '../../types';

function isAbsoluteHttpUrl(pathOrUrl: string): boolean {
  return /^https?:\/\//i.test(pathOrUrl);
}

function encodeSegment(segment: string): string {
  try {
    return encodeURIComponent(segment);
  } catch {
    return segment; // Lone surrogate, e.g. from a truncated emoji.
  }
}

/**
 * The backend stores media paths as raw file names, so there `%`, `?` and `#`
 * are literal characters. The exceptions are routes and URLs it builds itself
 * (/api/..., /cloud/...), which arrive ready to use.
 */
function encodeMediaPath(path: string): string {
  if (/^\/(api|cloud)\//.test(path)) return path;
  // Cache-buster that the backend appends to thumbnail paths.
  const suffix = path.match(/\?t=\d+$/)?.[0] ?? '';
  const filePath = path.slice(0, path.length - suffix.length);
  return filePath.split('/').map(encodeSegment).join('/') + suffix;
}

/**
 * Loadable URL for a media path or URL from the backend; '' if it must not be
 * loaded. Every media URL goes through here.
 */
export function toAbsoluteUrl(pathOrUrl: string): string {
  const url = isAbsoluteHttpUrl(pathOrUrl)
    ? pathOrUrl
    : getRuntimeHostBase() +
      encodeMediaPath(pathOrUrl.startsWith('/') ? pathOrUrl : `/${pathOrUrl}`);
  return isOutboundUrlAllowed(url) ? url : '';
}

/** Playback URL for video. Prefer signedUrl; else local path. cloud: returns '' (fetch signed URL separately). */
export function getVideoPlaybackUrl(video: Video): string {
  if (video.signedUrl) {
    return toAbsoluteUrl(video.signedUrl);
  }
  if (video.videoPath) {
    if (isAbsoluteHttpUrl(video.videoPath)) {
      return toAbsoluteUrl(video.videoPath);
    }
    if (video.videoPath.startsWith('mount:')) {
      return video.id ? getMountVideoUrl(video.id) : '';
    }
    if (video.videoPath.startsWith('cloud:')) return '';
    return toAbsoluteUrl(video.videoPath);
  }
  return '';
}

/** Mount-directory streaming URL. Use for videoPath starting with mount:. */
export function getMountVideoUrl(videoId: string): string {
  return toAbsoluteUrl(`/api/mount-video/${encodeSegment(videoId)}`);
}

/**
 * Fallback cloud redirect route from 01-api-overview.md.
 * Used when signed URL APIs are unavailable but backend can redirect to cloud media.
 */
export function getCloudVideoRedirectUrl(filename: string): string {
  const normalizedFilename = filename.trim();
  if (normalizedFilename.length === 0) return '';
  return toAbsoluteUrl(`/cloud/videos/${encodeURIComponent(normalizedFilename)}`);
}

/** Author avatar URL. Returns empty string for cloud: paths (caller must fetch signed URL) or missing data. */
export function getAuthorAvatarUrl(video: Video): string {
  const path = video.authorAvatarPath;
  if (!path) return '';
  if (isAbsoluteHttpUrl(path)) {
    return toAbsoluteUrl(path);
  }
  if (path.startsWith('cloud:')) return '';
  return toAbsoluteUrl(path);
}

/**
 * Thumbnail URL. Use signedThumbnailUrl or thumbnailPath. An unsigned cloud:
 * path falls back to the backend's image route, which costs a request only when
 * the image is displayed. MyTube's nginx frontend does not proxy that route, so
 * signed URLs are still preferred.
 */
export function getThumbnailUrl(video: Video): string {
  if (video.signedThumbnailUrl) {
    return toAbsoluteUrl(video.signedThumbnailUrl);
  }
  if (video.thumbnailPath) {
    if (isAbsoluteHttpUrl(video.thumbnailPath)) {
      return toAbsoluteUrl(video.thumbnailPath);
    }
    if (video.thumbnailPath.startsWith('cloud:')) {
      const filename = video.thumbnailPath.slice('cloud:'.length);
      return filename.trim().length > 0
        ? toAbsoluteUrl(`/cloud/images/${encodeSegment(filename)}`)
        : '';
    }
    return toAbsoluteUrl(video.thumbnailPath);
  }
  if (video.thumbnailUrl) return toAbsoluteUrl(video.thumbnailUrl);
  return '';
}
