/**
 * Download status/history endpoints per 06-state-and-polling.md.
 */

import { apiGet } from '../client';
import {
  DownloadHistorySchema,
  DownloadStatusSchema,
  parseWithSchema,
} from '../schemas';
import type { DownloadHistoryItem, DownloadStatusResponse } from '../../../types';

export async function getDownloadStatus(): Promise<DownloadStatusResponse> {
  const raw = await apiGet<unknown>('/download-status');
  return parseWithSchema(DownloadStatusSchema, raw, 'getDownloadStatus');
}

export async function getDownloadHistory(): Promise<DownloadHistoryItem[]> {
  const raw = await apiGet<unknown>('/downloads/history');
  return parseWithSchema(DownloadHistorySchema, raw, 'getDownloadHistory');
}
