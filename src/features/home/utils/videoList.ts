import { parseDurationToSeconds } from '../../../core/utils/duration';

export type RandomRank = (id: string) => number;

/**
 * Gives each id a random rank the first time it is asked for, and the same one after that.
 * Sorting by rank is an unbiased shuffle whose order survives refetches, and videos that
 * appear or disappear don't move the others.
 */
export function createRandomRank(random: () => number = Math.random): RandomRank {
  const ranks = new Map<string, number>();
  return id => {
    let rank = ranks.get(id);
    if (rank === undefined) {
      rank = random();
      ranks.set(id, rank);
    }
    return rank;
  };
}

export function shuffleByRank<T extends { id: string }>(items: T[], rank: RandomRank): T[] {
  return [...items].sort((a, b) => rank(a.id) - rank(b.id));
}

/** Watched share as 0-100, or null when the position or the duration is unknown. */
export function getProgressPercent(
  progress: number | null | undefined,
  duration: string | null | undefined
): number | null {
  if (progress == null || !Number.isFinite(progress) || duration == null) return null;
  const total = parseDurationToSeconds(duration);
  if (total <= 0) return null;
  return Math.min(100, Math.max(0, (progress / total) * 100));
}
