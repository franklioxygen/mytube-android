import { useCallback, useEffect, useRef, useState } from 'react';
import { getAuthorChannelUrl, getVideo } from '../../../core/api/endpoints/videos';
import { getCloudSignedUrl } from '../../../core/api/endpoints/cloud';
import {
  getCloudVideoRedirectUrl,
  getVideoPlaybackUrl,
} from '../../../core/utils/mediaUrl';
import type { Video } from '../../../types';
import { getResumeSeconds } from '../utils/playback';

function getCloudSignedUrlValue(response: unknown): string | null {
  if (response == null || typeof response !== 'object') return null;
  const payload = response as { success?: unknown; url?: unknown };
  if (payload.success === false) return null;
  return typeof payload.url === 'string' && payload.url.length > 0
    ? payload.url
    : null;
}

async function resolvePlaybackUrl(video: Video): Promise<string> {
  const url = getVideoPlaybackUrl(video);
  if (url || !video.videoPath?.startsWith('cloud:')) return url;
  const name = video.videoPath.replace(/^cloud:/, '').trim();
  if (name.length === 0) return '';
  try {
    const signedUrl = getCloudSignedUrlValue(await getCloudSignedUrl(name, 'video'));
    const resolved = signedUrl && getVideoPlaybackUrl({ ...video, signedUrl });
    if (resolved) return resolved;
  } catch {
    // The redirect route below still works when signing is unavailable.
  }
  return getCloudVideoRedirectUrl(name);
}

interface PlaybackSource {
  /** Changes with every (re)load, so the player can be recreated after an error. */
  id: number;
  url: string;
  startSeconds: number;
}

interface VideoDetailState {
  video: Video | null;
  playback: PlaybackSource | null;
  authorChannelUrl: string | null;
  loading: boolean;
  error: string | null;
}

export type LoadResult = 'loaded' | 'failed' | 'superseded';

/** Loads a video and its playback URL. Only the latest request may update state. */
export function useVideoDetail(videoId: string) {
  const [state, setState] = useState<VideoDetailState>({
    video: null,
    playback: null,
    authorChannelUrl: null,
    loading: true,
    error: null,
  });
  const requestRef = useRef(0);

  const load = useCallback(
    async (startSeconds?: number): Promise<LoadResult> => {
      const request = ++requestRef.current;
      const update = (patch: Partial<VideoDetailState>) => {
        if (request !== requestRef.current) return false;
        setState(previous => ({ ...previous, ...patch }));
        return true;
      };

      update({ loading: true, error: null });
      try {
        const video = await getVideo(videoId);
        if (!update({ video })) return 'superseded';

        if (typeof video.sourceUrl === 'string' && video.sourceUrl.trim().length > 0) {
          getAuthorChannelUrl(video.sourceUrl)
            .then(channel => {
              if (channel.success) update({ authorChannelUrl: channel.channelUrl });
            })
            .catch(() => {
              // optional metadata enhancement
            });
        }

        const url = await resolvePlaybackUrl(video);
        const playback = {
          id: request,
          url,
          startSeconds: startSeconds ?? getResumeSeconds(video),
        };
        return update({ playback, loading: false }) ? 'loaded' : 'superseded';
      } catch (e) {
        const error = (e as { message?: string }).message ?? 'Failed to load video';
        return update({ loading: false, error }) ? 'failed' : 'superseded';
      }
    },
    [videoId]
  );

  useEffect(() => {
    load();
    return () => {
      requestRef.current += 1;
    };
  }, [load]);

  return { ...state, load };
}
