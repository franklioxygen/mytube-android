import type { Translation } from '../../types';
import type en from '../en/instruction';

const instruction: Translation<typeof en> = {
  title: '帮助',
  intro: 'MyTube Android 可用于浏览和播放您的视频库。使用顶部的搜索栏，可按标题、作者、描述或标签查找视频。',
  homeHeading: '首页',
  homeBody: '使用首页顶部的标签页切换：\n• 所有视频：您的整个视频库。\n• 收藏夹：您保存的收藏夹。\n• 历史：您看过的视频。',
  menuBody: '从顶部栏打开菜单，可前往“下载”、“订阅”、“设置”、“收藏”、“作者”以及本“使用说明”页面。退出登录也在“设置”中。',
  versionHeading: '版本',
  versionBody: '可在“设置”中查看版本信息。',
  serverVersion: '服务器：{{version}}',
};

export default instruction;
