import { formatSecondsToDuration } from './duration';

/** Backend durations are either already "H:MM:SS" or a plain number of seconds. */
export function formatDuration(duration: string): string {
  const seconds = Number(duration);
  return Number.isFinite(seconds) ? formatSecondsToDuration(seconds) : duration;
}
