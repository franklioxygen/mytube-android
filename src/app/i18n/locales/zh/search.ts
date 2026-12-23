import type { Translation } from '../../types';
import type en from '../en/search';

const search: Translation<typeof en> = {
  loading: '正在加载视频…',
  loadFailed: '加载视频失败',
  resultCount_one: '{{count}} 个结果',
  resultCount_other: '{{count}} 个结果',
  noMatches: '未找到匹配的视频。',
  noVideos: '没有可用的视频。',
};

export default search;
