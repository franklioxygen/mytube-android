/**
 * Client-side models per 03-data-models.md and web frontend parity.
 * Critical: video.progress is number in seconds; visibility 1 = visible, 0 = hidden.
 */

export interface Subtitle {
  language: string;
  filename: string;
  path: string;
}

export interface Video {
  id: string;
  title: string;
  author?: string;
  source?: 'youtube' | 'bilibili' | 'local' | 'missav' | string;
  sourceUrl?: string;
  date?: string;
  addedAt?: string;
  createdAt?: string;
  updatedAt?: string;
  videoPath?: string;
  thumbnailPath?: string | null;
  thumbnailUrl?: string;
  signedUrl?: string;
  signedThumbnailUrl?: string;
  description?: string;
  duration?: string;
  fileSize?: string;
  tags?: string[];
  rating?: number;
  viewCount?: number;
  progress?: number;
  lastPlayedAt?: number;
  visibility?: number;
  subtitles?: Subtitle[];
  authorAvatarFilename?: string;
  authorAvatarPath?: string;
}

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
export interface DownloadInfo {
  id: string;
  title?: string;
  author?: string;
  /** Epoch milliseconds. */
  timestamp?: number;
  /** Percent, 0-100. */
  progress?: number;
  speed?: string;
  totalSize?: string;
  downloadedSize?: string;
  filename?: string;
  sourceUrl?: string;
  type?: string;
  [key: string]: unknown;
}

/** Finished download (GET /api/downloads/history). */
export interface DownloadHistoryItem {
  id: string;
  title?: string;
  author?: string;
  status?: DownloadHistoryStatus;
  /** Epoch milliseconds. */
  finishedAt?: number;
  /** Error text, or a JSON note when a download was saved with gaps. */
  error?: string;
  sourceUrl?: string;
  totalSize?: string;
  videoId?: string;
  [key: string]: unknown;
}

export interface DownloadStatusResponse {
  activeDownloads: DownloadInfo[];
  queuedDownloads: DownloadInfo[];
}

/** Subscription DTO (GET /api/subscriptions). */
export interface Subscription {
  id: string;
  author?: string;
  authorUrl?: string;
  /** Check interval in minutes. */
  interval?: number;
  /** Epoch milliseconds; null until the first check. */
  lastCheck?: number | null;
  downloadCount?: number | null;
  platform?: string | null;
  /** 0 = active, 1 = paused. */
  paused?: number | null;
  [key: string]: unknown;
}

export type SubscriptionTaskStatus =
  | 'active'
  | 'paused'
  | 'completed'
  | 'cancelled'
  | string;

/** Subscription task DTO (GET /api/subscriptions/tasks). */
export interface SubscriptionTask {
  id: string;
  subscriptionId?: string;
  author?: string;
  authorUrl?: string;
  platform?: string;
  playlistName?: string;
  status?: SubscriptionTaskStatus;
  totalVideos?: number;
  currentVideoIndex?: number;
  failedCount?: number;
  downloadedCount?: number;
  skippedCount?: number;
  /** Error text, or JSON when planning failed; see planningError. */
  error?: string;
  planningError?: { message: string };
  createdAt?: number;
  updatedAt?: number;
  [key: string]: unknown;
}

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

export interface PasswordEnabledResponse {
  enabled: boolean;
  waitTime?: number;
  loginRequired?: boolean;
  visitorUserEnabled?: boolean;
  isVisitorPasswordSet?: boolean;
  passwordLoginAllowed?: boolean;
  allowResetPassword?: boolean;
  websiteName?: string;
}

export interface LoginSuccess {
  success: true;
  role: 'admin' | 'visitor';
}

export interface LoginFailure {
  success: false;
  waitTime?: number;
  failedAttempts?: number;
  message?: string;
  statusCode?: number;
}

export type LoginResponse = LoginSuccess | LoginFailure;

export interface PasskeysExistsResponse {
  exists: boolean;
}

export interface PasskeyAuthBeginResponse {
  options: Record<string, unknown>;
  challenge: string;
}

export interface Settings {
  loginEnabled?: boolean;
  isPasswordSet?: boolean;
  isVisitorPasswordSet?: boolean;
  language?: string;
  theme?: 'light' | 'dark' | 'system';
  websiteName?: string;
  itemsPerPage?: number;
  infiniteScroll?: boolean;
  showYoutubeSearch?: boolean;
  cloudflaredTunnelEnabled?: boolean;
  cloudflaredToken?: string;
  defaultAutoPlay?: boolean;
  tags?: string[];
  [key: string]: unknown;
}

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
