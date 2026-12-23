import { useCallback, useMemo } from 'react';
import { useAuth } from '../core/auth/AuthContext';
import type { Collection } from '../types';
import { useVisibleVideos } from './useVisibleVideos';

/**
 * Returns a function that counts the videos of a collection the current role may see.
 * Backends before v1.11.32 include hidden videos in a visitor's collections.
 */
export function useCollectionVideoCount(): (collection: Collection) => number {
  const isVisitor = useAuth().role === 'visitor';
  const { data: videos } = useVisibleVideos({ enabled: isVisitor });
  const visibleIds = useMemo(
    () => (isVisitor && videos != null ? new Set(videos.map(v => v.id)) : null),
    [isVisitor, videos]
  );
  return useCallback(
    collection =>
      (collection.videos ?? []).filter(id => visibleIds == null || visibleIds.has(id)).length,
    [visibleIds]
  );
}
