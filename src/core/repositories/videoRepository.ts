/**
 * Video repository: wraps video endpoints.
 */

import * as videoEndpoints from '../api/endpoints/videos';
import { CloudRepository } from './cloudRepository';
import type { Video, Comment, ViewIncrementResponse, RateResponse } from '../../types';
import { queryKeys } from './queryKeys';

export const videoQueryKeys = {
  all: queryKeys.videos,
  detail: queryKeys.video,
  comments: queryKeys.videoComments,
};

export const VideoRepository = {
  getVideos: async (): Promise<Video[]> =>
    CloudRepository.signThumbnails(await videoEndpoints.getVideos()),

  getVideo: async (id: string): Promise<Video> =>
    CloudRepository.signVideoThumbnail(await videoEndpoints.getVideo(id)),

  getAuthorChannelUrl: (
    sourceUrl: string
  ): Promise<{ success: boolean; channelUrl: string | null }> =>
    videoEndpoints.getAuthorChannelUrl(sourceUrl),

  getVideoComments: (id: string): Promise<Comment[]> =>
    videoEndpoints.getVideoComments(id),

  postVideoView: (id: string): Promise<ViewIncrementResponse> =>
    videoEndpoints.postVideoView(id),

  putVideoProgress: (
    id: string,
    progress: number
  ): Promise<{ progress: number }> =>
    videoEndpoints.putVideoProgress(id, progress),

  postVideoRate: (id: string, rating: number): Promise<RateResponse> =>
    videoEndpoints.postVideoRate(id, rating),

  putVideo: (
    id: string,
    data: Partial<Video>
  ): Promise<{ success: boolean; video: Video }> =>
    videoEndpoints.putVideo(id, data),

  deleteVideo: (id: string): Promise<{ success: boolean }> =>
    videoEndpoints.deleteVideo(id),
};
