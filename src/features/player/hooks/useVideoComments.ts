import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useSnackbar } from '../../../app/providers';
import { VideoRepository, videoQueryKeys } from '../../../core/repositories';
import type { Comment } from '../../../types';

/**
 * Comments, loaded when the user asks for them. Fetched through the query cache
 * but not observed: saving a tag invalidates `videos`, which must not reload them.
 */
export function useVideoComments(videoId: string) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { showError } = useSnackbar();
  /** Null until loaded. */
  const [comments, setComments] = useState<Comment[] | null>(null);
  const [loading, setLoading] = useState(false);

  const loadComments = async () => {
    setLoading(true);
    try {
      setComments(
        await queryClient.fetchQuery({
          queryKey: videoQueryKeys.comments(videoId),
          queryFn: async () => {
            const list = await VideoRepository.getVideoComments(videoId);
            return Array.isArray(list) ? list : [];
          },
        })
      );
    } catch {
      showError(t('player:commentsFailed'));
    } finally {
      setLoading(false);
    }
  };

  return { comments, loading, loadComments };
}
