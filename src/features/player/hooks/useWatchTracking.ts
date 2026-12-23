import { useEffect, useMemo, useState } from 'react';
import { VideoRepository } from '../../../core/repositories';
import { createProgressWriter, createViewCounter } from '../utils/writers';

/**
 * Reports the view and the watch position to the backend. Visitors may do
 * neither, so for them this does nothing.
 */
export function useWatchTracking({
  videoId,
  canWrite,
  playerPaused,
  suspended,
}: {
  videoId: string;
  canWrite: boolean;
  playerPaused: boolean;
  suspended: boolean;
}) {
  const [progressWriter] = useState(() =>
    createProgressWriter(seconds => VideoRepository.putVideoProgress(videoId, seconds))
  );
  const [countView] = useState(() =>
    createViewCounter(() => VideoRepository.postVideoView(videoId))
  );

  // Save on pause, when leaving the screen or app, and on unmount.
  useEffect(() => {
    if (playerPaused) progressWriter.flush();
  }, [playerPaused, suspended, progressWriter]);
  useEffect(() => () => progressWriter.flush(), [progressWriter]);

  return useMemo(
    () => ({
      countView: () => {
        if (canWrite) countView();
      },
      recordProgress: (seconds: number) => {
        if (canWrite) progressWriter.record(seconds);
      },
      saveProgressNow: progressWriter.flush,
      /** The video is gone: drop the unsaved position. */
      stopTracking: progressWriter.stop,
    }),
    [canWrite, countView, progressWriter]
  );
}
