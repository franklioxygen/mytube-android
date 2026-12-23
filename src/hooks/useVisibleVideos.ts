import { useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { VideoRepository, videoQueryKeys } from '../core/repositories';
import { useAuth } from '../core/auth/AuthContext';
import { filterVisibleForRole } from '../core/utils/visibility';
import type { Video } from '../types';

/**
 * The video list, limited to what the current role may see.
 * Use this instead of querying videoQueryKeys.all directly: that cache is unfiltered.
 */
export function useVisibleVideos({ enabled = true }: { enabled?: boolean } = {}) {
  const { role } = useAuth();
  return useQuery({
    queryKey: videoQueryKeys.all,
    queryFn: () => VideoRepository.getVideos(),
    select: useCallback(
      (list: Video[]) => filterVisibleForRole(Array.isArray(list) ? list : [], role),
      [role]
    ),
    enabled,
  });
}
