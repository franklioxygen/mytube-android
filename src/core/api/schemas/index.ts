/**
 * Zod schemas at the API boundary. They are the only definition of these
 * shapes: src/types/models.ts derives the static types from them.
 *
 * Schemas are tolerant. Unknown fields are kept, and every field the backend
 * can leave out may be missing or null, so other backend versions still pass.
 * See parseWithSchema for what happens when a response does not match.
 */

import { z } from 'zod';
import { i18n } from '../../../app/i18n';
import type { AppError } from '../errors';

/**
 * A field that may be missing. The backend sends unset database columns as
 * null; those are read as undefined, so callers have one "no value" to handle.
 */
function optional<T extends z.ZodType>(schema: T) {
  return schema
    .nullable()
    .transform(value => value ?? undefined)
    .optional();
}

// Each `*Fields` object lists the fields the client knows. Types come from it
// and not from the `.loose()` schema, whose inferred type has an index
// signature that would let misspelled field names compile.

/**
 * The backend accepts entries with only one of filename and path, and does not
 * check the language, so the missing parts are filled in here.
 */
const subtitleSchema = z
  .looseObject({
    language: z.string().nullish(),
    filename: z.string().nullish(),
    path: z.string().nullish(),
  })
  .transform(({ language, filename, path }) => ({
    language: language ?? '',
    filename: filename ?? path?.split('/').pop() ?? '',
    path: path ?? (filename ? `/subtitles/${filename}` : ''),
  }));
export type SubtitleFields = z.output<typeof subtitleSchema>;

const videoFields = z.object({
  id: z.string(),
  title: z.string(),
  author: optional(z.string()),
  /** 'youtube', 'bilibili', 'local', 'missav', ... */
  source: optional(z.string()),
  sourceUrl: optional(z.string()),
  date: optional(z.string()),
  addedAt: optional(z.string()),
  createdAt: optional(z.string()),
  updatedAt: optional(z.string()),
  videoPath: optional(z.string()),
  thumbnailPath: z.string().nullable().optional(),
  thumbnailUrl: optional(z.string()),
  signedUrl: optional(z.string()),
  signedThumbnailUrl: optional(z.string()),
  description: optional(z.string()),
  duration: optional(z.string()),
  fileSize: optional(z.string()),
  tags: optional(z.array(z.string())),
  rating: optional(z.number()),
  viewCount: optional(z.number()),
  /** Seconds. */
  progress: optional(z.number()),
  lastPlayedAt: optional(z.number()),
  /** 1 = visible, 0 = hidden. */
  visibility: optional(z.number()),
  subtitles: optional(z.array(subtitleSchema)),
  authorAvatarFilename: optional(z.string()),
  authorAvatarPath: optional(z.string()),
});
export type VideoFields = z.output<typeof videoFields>;
export const VideoSchema = videoFields.loose();
export const VideoListSchema = z.array(VideoSchema);

const settingsFields = z.object({
  loginEnabled: optional(z.boolean()),
  isPasswordSet: optional(z.boolean()),
  isVisitorPasswordSet: optional(z.boolean()),
  language: optional(z.string()),
  theme: optional(z.enum(['light', 'dark', 'system'])),
  websiteName: optional(z.string()),
  itemsPerPage: optional(z.number()),
  infiniteScroll: optional(z.boolean()),
  showYoutubeSearch: optional(z.boolean()),
  cloudflaredTunnelEnabled: optional(z.boolean()),
  cloudflaredToken: optional(z.string()),
  defaultAutoPlay: optional(z.boolean()),
  tags: optional(z.array(z.string())),
});
export type SettingsFields = z.output<typeof settingsFields>;
export const SettingsSchema = settingsFields.loose();

/** Active or queued download (GET /api/download-status). */
const downloadInfoFields = z.object({
  id: z.string(),
  title: optional(z.string()),
  author: optional(z.string()),
  /** Epoch milliseconds. */
  timestamp: optional(z.number()),
  /** Percent, 0-100. */
  progress: optional(z.number()),
  speed: optional(z.string()),
  totalSize: optional(z.string()),
  downloadedSize: optional(z.string()),
  filename: optional(z.string()),
  sourceUrl: optional(z.string()),
  type: optional(z.string()),
});
export type DownloadInfoFields = z.output<typeof downloadInfoFields>;

export const DownloadStatusSchema = z.looseObject({
  activeDownloads: z.array(downloadInfoFields.loose()),
  queuedDownloads: z.array(downloadInfoFields.loose()),
});

/** Finished download (GET /api/downloads/history). */
const downloadHistoryItemFields = z.object({
  id: z.string(),
  title: optional(z.string()),
  author: optional(z.string()),
  /** See DownloadHistoryStatus; a plain string so new values still pass. */
  status: optional(z.string()),
  /** Epoch milliseconds. */
  finishedAt: optional(z.number()),
  /** Error text, or a JSON note when a download was saved with gaps. */
  error: optional(z.string()),
  sourceUrl: optional(z.string()),
  totalSize: optional(z.string()),
  videoId: optional(z.string()),
});
export type DownloadHistoryItemFields = z.output<
  typeof downloadHistoryItemFields
>;
export const DownloadHistorySchema = z.array(downloadHistoryItemFields.loose());

/** Subscription (GET /api/subscriptions): a database row, sent as it is. */
const subscriptionFields = z.object({
  id: z.string(),
  author: optional(z.string()),
  authorUrl: optional(z.string()),
  /** Check interval in minutes. */
  interval: optional(z.number()),
  /** Epoch milliseconds; null until the first check. */
  lastCheck: z.number().nullable().optional(),
  downloadCount: z.number().nullable().optional(),
  platform: z.string().nullable().optional(),
  /** 0 = active, 1 = paused. */
  paused: z.number().nullable().optional(),
});
export type SubscriptionFields = z.output<typeof subscriptionFields>;
export const SubscriptionListSchema = z.array(subscriptionFields.loose());

/** Subscription task (GET /api/subscriptions/tasks). */
const subscriptionTaskFields = z.object({
  id: z.string(),
  subscriptionId: optional(z.string()),
  author: optional(z.string()),
  authorUrl: optional(z.string()),
  platform: optional(z.string()),
  playlistName: optional(z.string()),
  /** See SubscriptionTaskStatus; a plain string so new values still pass. */
  status: optional(z.string()),
  totalVideos: optional(z.number()),
  currentVideoIndex: optional(z.number()),
  failedCount: optional(z.number()),
  downloadedCount: optional(z.number()),
  skippedCount: optional(z.number()),
  /** Error text, or JSON when planning failed; see planningError. */
  error: optional(z.string()),
  planningError: optional(z.looseObject({ message: z.string() })),
  /** Epoch milliseconds. */
  createdAt: optional(z.number()),
  updatedAt: optional(z.number()),
});
export type SubscriptionTaskFields = z.output<typeof subscriptionTaskFields>;
export const SubscriptionTaskListSchema = z.array(
  subscriptionTaskFields.loose()
);

export const LoginSuccessSchema = z.object({
  success: z.literal(true),
  role: z.enum(['admin', 'visitor']),
});

const loginFailureFields = z.object({
  success: z.literal(false),
  waitTime: optional(z.number()),
  failedAttempts: optional(z.number()),
  message: optional(z.string()),
  statusCode: optional(z.number()),
});
export type LoginFailureFields = z.output<typeof loginFailureFields>;
export const LoginFailureSchema = loginFailureFields.loose();

export const LoginResponseSchema = z.union([
  LoginSuccessSchema,
  LoginFailureSchema,
]);

const passwordEnabledFields = z.object({
  enabled: z.boolean(),
  waitTime: optional(z.number()),
  loginRequired: optional(z.boolean()),
  visitorUserEnabled: optional(z.boolean()),
  isVisitorPasswordSet: optional(z.boolean()),
  passwordLoginAllowed: optional(z.boolean()),
  allowResetPassword: optional(z.boolean()),
  websiteName: optional(z.string()),
});
export type PasswordEnabledFields = z.output<typeof passwordEnabledFields>;
export const PasswordEnabledSchema = passwordEnabledFields.loose();

export interface ParseWithSchemaOptions {
  mode?: 'loose' | 'throw';
  errorCode?: AppError['code'];
  message?: string;
}

const MAX_REPORTED_PROBLEMS = 10;

/** Warnings already shown, so polling does not repeat them every few seconds. */
const reportedWarnings = new Set<string>();

/**
 * Names the endpoint and the failing paths, never the values: this also runs in
 * release builds, and responses can hold tokens. List indexes are left out, so
 * the same problem in many items is reported once.
 */
function warnValidationFailure(source: string, error: z.ZodError): void {
  const problems = new Set<string>();
  for (const issue of error.issues) {
    const path = issue.path
      .map(key => (typeof key === 'number' ? '[]' : String(key)))
      .join('.');
    problems.add(`${path || '(root)'}: ${issue.message}`);
  }
  const shown = [...problems].slice(0, MAX_REPORTED_PROBLEMS);
  if (problems.size > shown.length) {
    shown.push(`and ${problems.size - shown.length} more`);
  }
  const warning = `[schema:${source}] validation failed: ${shown.join('; ')}`;
  if (reportedWarnings.has(warning)) return;
  reportedWarnings.add(warning);
  console.warn(warning);
}

/**
 * Parse with a schema, returning typed data on success. Every failure logs a
 * warning. Then, in the default loose mode, a response with wrong fields is
 * returned as received, to keep the app available when one field drifts.
 * A response of the wrong kind altogether (e.g. an HTML page instead of a list)
 * is unusable and throws an AppError, as does any failure in 'throw' mode.
 */
export function parseWithSchema<T>(
  schema: z.ZodType<T>,
  data: unknown,
  source: string,
  options: ParseWithSchemaOptions = {}
): T {
  const result = schema.safeParse(data);
  if (result.success) return result.data;
  warnValidationFailure(source, result.error);
  const isWrongKind = result.error.issues.some(
    issue => issue.path.length === 0
  );
  if (options.mode === 'throw' || isWrongKind) {
    const appError: AppError = {
      code: options.errorCode ?? 'SERVER',
      message: options.message ?? i18n.t('errorInvalidResponse', { source }),
      raw: data,
      recoverable: false,
    };
    throw appError;
  }
  return data as T;
}
