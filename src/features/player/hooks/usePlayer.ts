import { useEffect, useRef, useState } from 'react';
import type {
  OnLoadData,
  OnProgressData,
  OnVideoErrorData,
  VideoRef,
} from 'react-native-video';
import { useTranslation } from 'react-i18next';
import { useSnackbar } from '../../../app/providers';
import { getResolutionLabel } from '../utils/playback';
import type { PlaybackCarryOver } from '../utils/playback';
import { createPlaybackClock } from '../utils/playbackClock';
import { usePlaybackState } from './usePlaybackState';
import type { useVideoDetail } from './useVideoDetail';
import { useWatchTracking } from './useWatchTracking';

interface PlayerOptions {
  videoId: string;
  detail: ReturnType<typeof useVideoDetail>;
  canWrite: boolean;
  /** Player state carried over from the previous video. */
  carryOver: PlaybackCarryOver | undefined;
  /** Undefined until settings are loaded. */
  defaultAutoPlay: boolean | undefined;
  /** First of Up Next, opened at the end when auto-play next is on. */
  nextVideoId: string | undefined;
  onOpenVideo: ((videoId: string, playback: PlaybackCarryOver) => void) | undefined;
}

export type Player = ReturnType<typeof usePlayer>;

/**
 * Everything the player surface and its controls share: the native player's
 * state and events, and the actions of the control buttons.
 */
export function usePlayer({
  videoId,
  detail: { playback, loading, load },
  canWrite,
  carryOver,
  defaultAutoPlay,
  nextVideoId,
  onOpenVideo,
}: PlayerOptions) {
  const { t } = useTranslation();
  const { showError } = useSnackbar();

  const [playbackRate, setPlaybackRate] = useState(carryOver?.playbackRate ?? 1);
  const [autoPlayNext, setAutoPlayNext] = useState(carryOver?.autoPlayNext ?? false);
  const [subtitlesEnabled, setSubtitlesEnabled] = useState(
    carryOver?.subtitlesEnabled ?? false
  );
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isLooping, setIsLooping] = useState(false);
  const [duration, setDuration] = useState(0);
  const [resolution, setResolution] = useState<string | null>(null);
  /** The native error text, which may be empty; null means no error. */
  const [playbackError, setPlaybackError] = useState<string | null>(null);

  const videoRef = useRef<VideoRef>(null);
  const nextAfterFullscreenRef = useRef<string | null>(null);
  const [clock] = useState(createPlaybackClock);
  const {
    isPaused,
    playerPaused,
    suspended,
    isBuffering,
    isPlayingRef,
    endedRef,
    setIsPaused,
    handleNativePlayingChange,
    handleBuffer,
    handleEnded,
    resetNativeState,
  } = usePlaybackState({ autoStart: carryOver?.autoPlay ?? false, defaultAutoPlay });
  const { countView, recordProgress, saveProgressNow, stopTracking } = useWatchTracking({
    videoId,
    canWrite,
    playerPaused,
    suspended,
  });

  useEffect(() => {
    if (playback != null) clock.set(playback.startSeconds);
  }, [playback, clock]);

  const seekTo = (seconds: number) => {
    const target = Math.max(0, duration > 0 ? Math.min(seconds, duration) : seconds);
    videoRef.current?.seek(target);
    endedRef.current = false;
    clock.set(target);
    recordProgress(target);
  };

  const openVideo = (id: string, autoPlay: boolean) => {
    onOpenVideo?.(id, { autoPlay, autoPlayNext, playbackRate, subtitlesEnabled });
  };

  /** Reloads the video too: a signed URL may have expired. */
  const retry = async () => {
    const result = await load(clock.get());
    if (result === 'loaded') {
      resetNativeState();
      setPlaybackError(null);
    } else if (result === 'failed') {
      showError(t('player:reloadFailed'));
    }
  };

  const togglePlay = () => {
    if (playbackError != null) {
      setIsPaused(false);
      if (!loading) retry();
      return;
    }
    // The native player stays at the end until it is told to seek.
    if (isPaused && endedRef.current) seekTo(0);
    setIsPaused(!isPaused);
  };

  const toggleFullscreen = () => {
    if (isFullscreen) {
      videoRef.current?.dismissFullscreenPlayer();
    } else {
      videoRef.current?.presentFullscreenPlayer();
    }
  };

  const handleLoad = ({ duration: seconds, naturalSize }: OnLoadData) => {
    setDuration(seconds);
    if (naturalSize.height > 0) setResolution(getResolutionLabel(naturalSize.height));
  };

  const handleProgress = ({ currentTime }: OnProgressData) => {
    if (endedRef.current) return;
    clock.set(currentTime);
    // Events while paused or loading are not something the user watched.
    if (isPlayingRef.current) recordProgress(currentTime);
  };

  const handlePlayingChange = ({ isPlaying }: { isPlaying: boolean }) => {
    if (isPlaying) countView();
    handleNativePlayingChange(isPlaying);
  };

  const handleEnd = () => {
    if (isLooping) return;
    handleEnded();
    clock.set(0);
    // The end and not 0, which the backend ignores for a video watched further than
    // 30 s. Same value as the web client; getResumeSeconds starts it over.
    recordProgress(Math.max(0, Math.floor(duration) - 1));
    saveProgressNow();
    if (!autoPlayNext || nextVideoId == null) return;
    if (isFullscreen) {
      // The native fullscreen dialog outlives the player view, so close it first.
      nextAfterFullscreenRef.current = nextVideoId;
      videoRef.current?.dismissFullscreenPlayer();
    } else {
      openVideo(nextVideoId, true);
    }
  };

  const handleFullscreenDismissed = () => {
    setIsFullscreen(false);
    const next = nextAfterFullscreenRef.current;
    nextAfterFullscreenRef.current = null;
    if (next != null) openVideo(next, true);
  };

  const handleError = ({ error }: OnVideoErrorData) => {
    resetNativeState();
    setPlaybackError(error.errorString ?? '');
    if (isFullscreen) videoRef.current?.dismissFullscreenPlayer();
  };

  return {
    videoRef,
    clock,
    duration,
    resolution,
    isPaused,
    playerPaused,
    isBuffering,
    playbackError,
    playbackRate,
    setPlaybackRate,
    autoPlayNext,
    setAutoPlayNext,
    subtitlesEnabled,
    toggleSubtitles: () => setSubtitlesEnabled(enabled => !enabled),
    isLooping,
    toggleLoop: () => setIsLooping(looping => !looping),
    isFullscreen,
    toggleFullscreen,
    togglePlay,
    seekTo,
    seekBy: (seconds: number) => seekTo(clock.get() + seconds),
    retry,
    stopTracking,
    openUpNext: (id: string) => openVideo(id, !isPaused),
    /** Event handlers of the native player. */
    videoEvents: {
      onLoad: handleLoad,
      onProgress: handleProgress,
      onPlaybackStateChanged: handlePlayingChange,
      onBuffer: ({ isBuffering: buffering }: { isBuffering: boolean }) =>
        handleBuffer(buffering),
      onError: handleError,
      onEnd: handleEnd,
      onFullscreenPlayerDidPresent: () => setIsFullscreen(true),
      onFullscreenPlayerDidDismiss: handleFullscreenDismissed,
    },
  };
}
