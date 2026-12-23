/**
 * Backend writes made by the player, kept free of React so their timing can be
 * tested directly.
 */

export const PROGRESS_WRITE_INTERVAL_MS = 10000;
const MAX_BACKOFF_FACTOR = 8;

export interface ProgressWriter {
  /** Note the current position; saves it when the write interval has passed. */
  record: (seconds: number) => void;
  /** Save the last noted position now (pause, leaving the screen). */
  flush: () => void;
  /** Drop everything, e.g. after the video was deleted. */
  stop: () => void;
}

/**
 * Throttled by attempt, not by success, so a failing backend is not hit on every
 * progress event. Consecutive failures double the interval, up to 80 seconds.
 */
export function createProgressWriter(
  save: (seconds: number) => Promise<unknown>
): ProgressWriter {
  let pending: number | null = null;
  let lastSaved: number | null = null;
  let lastAttemptAt = Date.now();
  let failures = 0;
  let inFlight = false;
  let flushQueued = false;
  let stopped = false;

  const write = async (): Promise<void> => {
    if (stopped || inFlight || pending == null) return;
    const value = pending;
    pending = null;
    // The backend stores whole seconds.
    if (Math.floor(value) === lastSaved) return;

    inFlight = true;
    lastAttemptAt = Date.now();
    try {
      await save(value);
      lastSaved = Math.floor(value);
      failures = 0;
    } catch {
      failures += 1;
      pending = pending ?? value;
    }
    inFlight = false;
    if (flushQueued) {
      flushQueued = false;
      await write();
    }
  };

  return {
    record: seconds => {
      pending = seconds;
      const interval =
        PROGRESS_WRITE_INTERVAL_MS * Math.min(2 ** failures, MAX_BACKOFF_FACTOR);
      if (Date.now() - lastAttemptAt >= interval) write();
    },
    flush: () => {
      if (inFlight) {
        flushQueued = true;
      } else {
        write();
      }
    },
    stop: () => {
      stopped = true;
    },
  };
}

/** Posts at most one successful view; a failed post is retried on the next call. */
export function createViewCounter(post: () => Promise<unknown>): () => void {
  let counted = false;
  return () => {
    if (counted) return;
    counted = true;
    post().catch(() => {
      counted = false;
    });
  };
}

export interface LatestValueWriter<T> {
  /** The value the user sees: the last one submitted or confirmed. */
  current: () => T;
  submit: (value: T) => void;
  /** Adopt a value loaded from the server, unless a write is still running. */
  reset: (value: T) => void;
}

/**
 * Optimistic writes of a whole value, one request at a time. Values submitted
 * during a request collapse into the latest one, and a failure falls back to the
 * last value the server confirmed.
 */
export function createLatestValueWriter<T>(options: {
  initial: T;
  write: (value: T) => Promise<unknown>;
  onChange: (value: T) => void;
  onSaved?: () => void;
  onError: (error: unknown) => void;
}): LatestValueWriter<T> {
  const { write, onChange, onSaved, onError } = options;
  let confirmed = options.initial;
  let desired = options.initial;
  let running = false;

  const run = async (): Promise<void> => {
    if (running) return;
    running = true;
    while (desired !== confirmed) {
      const sending = desired;
      try {
        await write(sending);
        confirmed = sending;
        if (desired === sending) onSaved?.();
      } catch (error) {
        if (desired === sending) {
          desired = confirmed;
          onChange(confirmed);
          onError(error);
        }
      }
    }
    running = false;
  };

  return {
    current: () => desired,
    submit: value => {
      desired = value;
      onChange(value);
      run();
    },
    reset: value => {
      if (running) return;
      confirmed = value;
      desired = value;
      onChange(value);
    },
  };
}
