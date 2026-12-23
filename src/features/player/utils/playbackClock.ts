/**
 * Playback position kept outside React state: it changes four times a second
 * and only the progress bar needs to re-render for it.
 */

export interface PlaybackClock {
  get: () => number;
  set: (seconds: number) => void;
  subscribe: (listener: () => void) => () => void;
}

export function createPlaybackClock(): PlaybackClock {
  let current = 0;
  const listeners = new Set<() => void>();
  return {
    get: () => current,
    set: seconds => {
      if (seconds === current) return;
      current = seconds;
      listeners.forEach(listener => listener());
    },
    subscribe: listener => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
