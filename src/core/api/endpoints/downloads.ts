/**
 * Download status/history endpoints per 06-state-and-polling.md.
 */

import { apiGet } from '../client';
import type { DownloadHistoryItem, DownloadStatusResponse } from '../../../types';

export function getDownloadStatus(): Promise<DownloadStatusResponse> {
  return apiGet<DownloadStatusResponse>('/download-status');
}

export function getDownloadHistory(): Promise<DownloadHistoryItem[]> {
  return apiGet<DownloadHistoryItem[]>('/downloads/history');
}
