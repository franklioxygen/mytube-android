import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useIsFocused } from '@react-navigation/native';

const NATIVE_STATE_SETTLE_MS = 250;

function useIsAppActive(): boolean {
  const [active, setActive] = useState(AppState.currentState !== 'background');
  useEffect(() => {
    const subscription = AppState.addEventListener('change', next => {
      setActive(next === 'active');
    });
    return () => subscription.remove();
  }, []);
  return active;
}

/**
 * Whether the video should play.
 *
 * `isPaused` is what the user wants; `playerPaused` also holds playback while
 * another screen covers this one or the app is in the background.
 *
 * The native player can start or stop on its own (fullscreen controls, another
 * app taking audio focus), so its state is copied back into `isPaused`. Native
 * reports "not playing" just before "buffering", hence the short settling delay.
 */
export function usePlaybackState({
  autoStart,
  defaultAutoPlay,
}: {
  autoStart: boolean;
  /** Undefined until settings are loaded. */
  defaultAutoPlay: boolean | undefined;
}) {
  const isFocused = useIsFocused();
  const isAppActive = useIsAppActive();
  const suspended = !isFocused || !isAppActive;

  const [isPaused, setIsPausedState] = useState(!autoStart);
  const [isBuffering, setIsBuffering] = useState(false);
  const isPlayingRef = useRef(false);
  const isBufferingRef = useRef(false);
  const endedRef = useRef(false);
  // The default applies once, and never over a choice the user already made.
  const startDecidedRef = useRef(autoStart);
  const settleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cancelSettle = useCallback(() => {
    if (settleTimerRef.current != null) clearTimeout(settleTimerRef.current);
    settleTimerRef.current = null;
  }, []);

  const setIsPaused = useCallback((paused: boolean) => {
    startDecidedRef.current = true;
    setIsPausedState(paused);
  }, []);

  useEffect(() => {
    if (defaultAutoPlay == null || startDecidedRef.current) return;
    setIsPaused(!defaultAutoPlay);
  }, [defaultAutoPlay, setIsPaused]);

  // A stop caused by leaving the screen is not a pause the user asked for.
  const suspendedRef = useRef(suspended);
  useEffect(() => {
    suspendedRef.current = suspended;
    if (suspended) cancelSettle();
  }, [suspended, cancelSettle]);

  useEffect(() => cancelSettle, [cancelSettle]);

  const handleNativePlayingChange = useCallback(
    (isPlaying: boolean) => {
      isPlayingRef.current = isPlaying;
      if (isPlaying) endedRef.current = false;
      cancelSettle();
      if (suspendedRef.current) return;
      settleTimerRef.current = setTimeout(() => {
        settleTimerRef.current = null;
        if (isPlayingRef.current) {
          setIsPaused(false);
        } else if (!isBufferingRef.current) {
          setIsPaused(true);
        }
      }, NATIVE_STATE_SETTLE_MS);
    },
    [cancelSettle, setIsPaused]
  );

  const handleBuffer = useCallback((buffering: boolean) => {
    isBufferingRef.current = buffering;
    setIsBuffering(buffering);
  }, []);

  /** The player failed or was recreated: forget what the old one reported. */
  const resetNativeState = useCallback(() => {
    cancelSettle();
    isPlayingRef.current = false;
    endedRef.current = false;
    handleBuffer(false);
  }, [cancelSettle, handleBuffer]);

  const handleEnded = useCallback(() => {
    cancelSettle();
    isPlayingRef.current = false;
    endedRef.current = true;
    setIsPaused(true);
  }, [cancelSettle, setIsPaused]);

  return {
    isPaused,
    playerPaused: isPaused || suspended,
    suspended,
    isBuffering,
    isPlayingRef,
    endedRef,
    setIsPaused,
    handleNativePlayingChange,
    handleBuffer,
    handleEnded,
    resetNativeState,
  };
}
