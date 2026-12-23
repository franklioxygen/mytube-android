import type { Translation } from '../../types';
import type en from '../en/common';

const common: Translation<typeof en> = {
  appName: 'MyTube',
  home: '视频',
  downloads: '下载',
  subscriptions: '订阅',
  collections: '收藏',
  settings: '设置',
  video: '视频',
  collection: '收藏夹',
  author: '作者',
  manage: '管理',
  search: '搜索',
  instruction: '使用说明',
  account: '账户',
  about: '关于',
  logOut: '退出登录',
  loading: '加载中…',
  language: '语言',
  languageEn: 'English',
  languageEs: 'Español',
  languageZh: '中文',

  tabAllVideos: '所有视频',
  tabCollections: '收藏夹',
  tabHistory: '历史',

  emptyCollections: '尚无收藏。',
  emptyHistory: '尚无历史记录。',
  emptyDownloadQueue: '没有进行中或排队的下载。',
  emptyDownloadHistory: '尚无下载历史。',
  emptyVideos: '未找到视频。',

  modalAddToCollection: '加入收藏夹',
  modalPlaybackSpeed: '播放速度',
  modalDeleteVideoTitle: '删除该视频?',
  modalDeleteCollectionTitle: '删除该收藏夹?',
  modalTagsTitle: '编辑标签',

  actionSave: '保存',
  actionCancel: '取消',
  actionDelete: '删除',
  actionRetry: '重试',
  actionBack: '返回',
  clear: '清除',

  sectionQueue: '队列',
  sectionHistory: '历史',
  loadingDownloads: '正在加载下载…',
  refreshFailed: '刷新失败：{{message}}',
  downloadIncomplete: '已保存，但内容不完整（跳过 {{count}} 个分片）。',
  searchVideosPlaceholder: '搜索视频',
  menu: '菜单',
  goToHome: '回到首页',

  startupSlow: '启动时间比预期更长。请检查服务器地址并重试。',
  startupFailed: '无法连接到服务器。请确认服务器正在运行，然后重试。',
  retryStartup: '重试启动',
  changeBackendUrl: '更改服务器地址',
};

export default common;
