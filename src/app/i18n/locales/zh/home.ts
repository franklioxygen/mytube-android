import type { Translation } from '../../types';
import type en from '../en/home';

const home: Translation<typeof en> = {
  sort: '排序',
  closeSortMenu: '关闭排序菜单',
  sortDateAddedNewest: '添加日期（最新）',
  sortDateAddedOldest: '添加日期（最早）',
  sortViewsHighToLow: '观看次数（从高到低）',
  sortViewsLowToHigh: '观看次数（从低到高）',
  sortNameAz: '名称（A-Z）',
  sortCreateDateNewest: '视频创建日期（最新）',
  sortCreateDateOldest: '视频创建日期（最早）',
  sortRandom: '随机排序',

  justNow: '刚刚',
  hoursAgo_one: '{{count}} 小时前',
  hoursAgo_other: '{{count}} 小时前',
  today: '今天',
  thisWeek: '本周',
  weeksAgo_one: '{{count}} 周前',
  weeksAgo_other: '{{count}} 周前',
  views_one: '{{formattedCount}} 次观看',
  views_other: '{{formattedCount}} 次观看',
  videoCount_one: '{{count}} 个视频',
  videoCount_other: '{{count}} 个视频',

  loadingVideos: '正在加载视频…',
  loadVideosFailed: '加载视频失败',
  loadCollectionsFailed: '加载收藏夹失败',
  loadHistoryFailed: '加载历史记录失败',

  filterTag: '标签：{{name}}',
  filterAuthor: '作者：{{name}}',
  clearFilter: '清除筛选',

  toggleSidebar: '显示或隐藏侧边栏',
  closeSidebar: '关闭侧边栏',
  sidebarTags: '标签',
  sidebarNoCollections: '暂无收藏夹',
  sidebarNoTags: '暂无标签',
  sidebarNoAuthors: '暂无作者',
  sidebarLoadFailed: '加载失败，点按重试。',
};

export default home;
