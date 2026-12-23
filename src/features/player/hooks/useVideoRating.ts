import { useEffect, useState } from 'react';
import { i18n } from '../../../app/i18n';
import { useSnackbar } from '../../../app/providers';
import { VideoRepository } from '../../../core/repositories';
import type { Video } from '../../../types';
import { createLatestValueWriter } from '../utils/writers';

/** The rating of the video, updated optimistically. */
export function useVideoRating(videoId: string, video: Video | null) {
  const { showError } = useSnackbar();
  const [rating, setRating] = useState<number | null>(null);
  const [writer] = useState(() =>
    createLatestValueWriter<number | null>({
      initial: null,
      write: async value => {
        if (value != null) await VideoRepository.postVideoRate(videoId, value);
      },
      onChange: setRating,
      onError: e =>
        showError((e as { message?: string }).message ?? i18n.t('player:rateFailed')),
    })
  );

  useEffect(() => {
    if (video != null) writer.reset(video.rating ?? null);
  }, [video, writer]);

  return { rating, rate: writer.submit };
}
