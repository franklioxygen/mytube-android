/**
 * Client-side models per 03-data-models.md and web frontend parity.
 *
 * Types of validated responses are derived from the schemas in
 * src/core/api/schemas: change the fields there. The rest have no schema.
 */

import type { z } from 'zod';
import type {
  DownloadHistoryItemFields,
  DownloadInfoFields,
  LoginFailureFields,
  LoginSuccessSchema,
  PasswordEnabledFields,
  SettingsFields,
  SubscriptionFields,
  SubscriptionTaskFields,
  SubtitleFields,
  VideoFields,
} from '../core/api/schemas';

export type Subtitle = SubtitleFields;
export type Video = VideoFields;

export interface Comment {
  id: string;
  author: string;
  content: string;
  date: string;
  avatar?: string;
}

export interface Collection {
  id: string;
  name: string;
  title?: string;
  videos: string[];
  createdAt: string;
  updatedAt?: string;
}

export type DownloadHistoryStatus =
  | 'success'
  | 'failed'
  | 'partial'
  | 'skipped'
  | 'deleted'
  | 'pending_retry'
  | string;

/** Active or queued download (GET /api/download-status). */
export type DownloadInfo = DownloadInfoFields;

/** Finished download (GET /api/downloads/history). */
export type DownloadHistoryItem = DownloadHistoryItemFields;

export interface DownloadStatusResponse {
  activeDownloads: DownloadInfo[];
  queuedDownloads: DownloadInfo[];
}

/** Subscription DTO (GET /api/subscriptions). */
export type Subscription = SubscriptionFields;

export type SubscriptionTaskStatus =
  | 'active'
  | 'paused'
  | 'completed'
  | 'cancelled'
  | string;

/** Subscription task DTO (GET /api/subscriptions/tasks). */
export type SubscriptionTask = SubscriptionTaskFields;

/** Search result item (online search). */
export interface SearchResultItem {
  id?: string;
  title: string;
  author?: string;
  thumbnailUrl?: string;
  sourceUrl?: string;
  [key: string]: unknown;
}

/** API response wrapper used by backend. */
export interface ApiResponse<T> {
  success: true;
  data: T;
  message?: string;
}

export type PasswordEnabledResponse = PasswordEnabledFields;

export type LoginSuccess = z.output<typeof LoginSuccessSchema>;

export type LoginFailure = LoginFailureFields;

export type LoginResponse = LoginSuccess | LoginFailure;

export interface PasskeysExistsResponse {
  exists: boolean;
}

export interface PasskeyAuthBeginResponse {
  options: Record<string, unknown>;
  challenge: string;
}

/** Indexable: the backend has many more settings than the client names. */
export type Settings = SettingsFields & { [key: string]: unknown };

export interface ViewIncrementResponse {
  success: true;
  viewCount?: number;
}

export interface RateResponse {
  success: true;
  video: Video;
}

export interface ProgressUpdateResponse {
  success: true;
  data: { progress: number };
  message?: string;
}

export interface CloudSignedUrlResponse {
  success: boolean;
  url?: string;
  cached?: boolean;
  message?: string;
}

export interface SystemVersion {
  currentVersion: string;
  latestVersion: string;
  releaseUrl: string;
  hasUpdate: boolean;
  error?: string;
}
