import type { Translation } from '../../types';
import type en from '../en/author';

const author: Translation<typeof en> = {
  loadingAuthors: '正在加载作者…',
  loadingVideos: '正在加载视频…',
  loadFailed: '加载视频失败',
  emptyAuthors: '未找到作者。',
  emptyVideos: '该作者没有视频。',
};

export default author;
