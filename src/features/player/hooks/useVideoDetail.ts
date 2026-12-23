import { useCallback, useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { i18n } from '../../../app/i18n';
import { getVideo } from '../../../core/api/endpoints/videos';
import { CloudRepository, VideoRepository } from '../../../core/repositories';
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
    const signedUrl = getCloudSignedUrlValue(await CloudRepository.getSignedUrl(name, 'video'));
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
  loading: boolean;
  error: string | null;
}

export type LoadResult = 'loaded' | 'failed' | 'superseded';

/** Optional extra: null while loading and when the backend does not know it. */
export function useAuthorChannelUrl(sourceUrl: string | undefined): string | null {
  const { data } = useQuery({
    queryKey: ['authorChannelUrl', sourceUrl],
    queryFn: async () => {
      const channel = await VideoRepository.getAuthorChannelUrl(sourceUrl ?? '');
      return channel.success ? channel.channelUrl ?? null : null;
    },
    enabled: typeof sourceUrl === 'string' && sourceUrl.trim().length > 0,
  });
  return data ?? null;
}

/**
 * Loads a video and its playback URL. Only the latest request may update state.
 *
 * Deliberately not a query: a cached video would resume at an old position, and a
 * background refetch (every change to a video invalidates `videos`) could replace
 * the signed URL and restart the player. The endpoint is called directly because
 * VideoRepository.getVideo waits for a thumbnail URL that the player does not show.
 */
export function useVideoDetail(videoId: string) {
  const [state, setState] = useState<VideoDetailState>({
    video: null,
    playback: null,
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

        const url = await resolvePlaybackUrl(video);
        const playback = {
          id: request,
          url,
          startSeconds: startSeconds ?? getResumeSeconds(video),
        };
        return update({ playback, loading: false }) ? 'loaded' : 'superseded';
      } catch (e) {
        const error = (e as { message?: string }).message ?? i18n.t('player:loadFailed');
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
