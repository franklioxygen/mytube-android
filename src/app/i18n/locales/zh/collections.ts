import type { Translation } from '../../types';
import type en from '../en/collections';

const collections: Translation<typeof en> = {
  loading: '正在加载收藏夹…',
  loadFailed: '加载收藏夹失败',
  videoCount_one: '{{count}} 个视频',
  videoCount_other: '{{count}} 个视频',

  add: '+ 添加收藏夹',
  addLabel: '添加收藏夹',
  newTitle: '新建收藏夹',
  namePlaceholder: '收藏夹名称',
  create: '创建',
  creating: '正在创建…',
  created: '收藏夹已创建',
  createFailed: '创建收藏夹失败',

  edit: '编辑',
  rename: '重命名收藏夹',
  saving: '正在保存…',
  renamed: '收藏夹已重命名',
  renameFailed: '重命名收藏夹失败',

  delete: '删除收藏夹',
  deleteMessage: '删除此收藏夹？其中的视频不会被删除。',
  deleting: '正在删除…',
  deleted: '收藏夹已删除',
  deleteFailed: '删除收藏夹失败',

  notFound: '未找到收藏夹。',
  emptyVideos: '此收藏夹中没有视频。',
  loadVideosFailed: '加载视频失败',
  remove: '移除',
  removeFromCollection: '从收藏夹中移除',
  removeMessage: '将“{{title}}”从此收藏夹中移除？视频不会被删除。',
  removed: '已从收藏夹中移除。',
  removeFailed: '从收藏夹中移除失败',
};

export default collections;
