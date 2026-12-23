import { parseDurationToSeconds } from '../../../core/utils/duration';
import type { Video } from '../../../types';

/** Player state handed to the next video when switching from Up Next. */
export interface PlaybackCarryOver {
  autoPlay?: boolean;
  autoPlayNext?: boolean;
  playbackRate?: number;
  subtitlesEnabled?: boolean;
}

const UP_NEXT_COUNT = 10;
const FINISHED_MARGIN_SECONDS = 2;
const CONTROLS_BAR_HEIGHT = 96;
const MIN_PLAYER_HEIGHT = 120;

/** Saved position to resume from; a video saved at its very end starts over. */
export function getResumeSeconds(
  video: Pick<Video, 'progress' | 'duration'>
): number {
  const progress = video.progress ?? 0;
  if (!Number.isFinite(progress) || progress <= 0) return 0;
  const duration = parseDurationToSeconds(video.duration ?? '');
  if (duration > 0 && progress >= duration - FINISHED_MARGIN_SECONDS) return 0;
  return progress;
}

/** The videos that follow the current one in list order, wrapping at the end. */
export function getUpNextVideos(videos: Video[], currentId: string): Video[] {
  const index = videos.findIndex(video => video.id === currentId);
  return [...videos.slice(index + 1), ...videos.slice(0, Math.max(index, 0))].slice(
    0,
    UP_NEXT_COUNT
  );
}

/** 16:9 at full width, reduced so the controls below stay in the viewport. */
export function getPlayerHeight(viewport: { width: number; height: number }): number {
  const available = Math.max(viewport.height - CONTROLS_BAR_HEIGHT, MIN_PLAYER_HEIGHT);
  return Math.min((viewport.width * 9) / 16, available);
}

/** Backend-provided links must not launch other schemes (tel:, intent:, …). */
export function isHttpUrl(url: string | null | undefined): url is string {
  return typeof url === 'string' && /^https?:\/\//i.test(url);
}

/** Format YYYYMMDD or ISO-like date strings to YYYY-MM-DD; returns null when not parseable. */
export function formatDate(date: string | undefined): string | null {
  if (!date) return null;
  if (/^\d{8}$/.test(date)) {
    return `${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6, 8)}`;
  }
  const ms = new Date(date).getTime();
  if (Number.isFinite(ms) && ms > 0) {
    return new Date(ms).toISOString().split('T')[0];
  }
  return null;
}

export function formatSeconds(secs: number): string {
  if (!Number.isFinite(secs) || secs < 0) return '0:00';
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = Math.floor(secs % 60);
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

/** Format duration string: if it's a plain number of seconds, convert to mm:ss or h:mm:ss. */
export function formatDuration(duration: string): string {
  const secs = Number(duration);
  if (!Number.isFinite(secs) || duration.includes(':')) return duration;
  return formatSeconds(secs);
}
