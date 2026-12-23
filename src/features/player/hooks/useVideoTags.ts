import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useSnackbar } from '../../../app/providers';
import { putVideo } from '../../../core/api/endpoints/videos';
import { videoQueryKeys } from '../../../core/repositories';
import type { Video } from '../../../types';
import { createLatestValueWriter } from '../utils/writers';

/** The tags of the video, updated optimistically. */
export function useVideoTags(videoId: string, video: Video | null, canWrite: boolean) {
  const queryClient = useQueryClient();
  const { show, showError } = useSnackbar();
  const [tags, setTags] = useState<string[]>([]);
  const [writer] = useState(() =>
    createLatestValueWriter<string[]>({
      initial: [],
      write: value => putVideo(videoId, { tags: value }),
      onChange: setTags,
      onSaved: () => {
        queryClient.invalidateQueries({ queryKey: videoQueryKeys.all });
        show('Tags updated.');
      },
      onError: e =>
        showError((e as { message?: string }).message ?? 'Failed to update tags'),
    })
  );

  useEffect(() => {
    if (video != null) writer.reset(video.tags ?? []);
  }, [video, writer]);

  /** Returns false if there was nothing to add. */
  const addTag = (tag: string): boolean => {
    const trimmed = tag.trim();
    const current = writer.current();
    if (!canWrite || !trimmed || current.includes(trimmed)) return false;
    writer.submit([...current, trimmed]);
    return true;
  };

  const removeTag = (tag: string) => {
    if (!canWrite) return;
    writer.submit(writer.current().filter(existing => existing !== tag));
  };

  return { tags, addTag, removeTag };
}
