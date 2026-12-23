import type { Video } from '../../types';
import type { Role } from './roleGate';

/**
 * Visitors must not see hidden videos (visibility 0). Current backends already leave them
 * out; older ones send them to everyone.
 */
export function filterVisibleForRole(videos: Video[], role: Role): Video[] {
  if (role !== 'visitor') return videos;
  return videos.filter(v => v.visibility !== 0);
}
