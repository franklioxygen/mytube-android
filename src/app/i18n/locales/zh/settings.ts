import type { Translation } from '../../types';
import type en from '../en/settings';

const settings: Translation<typeof en> = {
  loadFailed: '加载设置失败',
  saved: '设置已保存。',
  saveFailed: '保存设置失败',
  saveLabel: '保存设置',
  saving: '正在保存…',

  role: '角色：{{role}}',
  roleAdmin: '管理员',
  roleVisitor: '访客',
  changeBackendTitle: '更改服务器地址？',
  changeBackendMessage: '这将退出登录，并从此设备移除已保存的服务器地址。',
  changeBackendConfirm: '更改',

  languageHint: '点按更改',
  websiteName: '网站名称',
  autoPlay: '自动播放视频',
  autoPlayToggle: '切换自动播放视频',
  on: '开',
  off: '关',
  theme: '主题',
  themeValue: '主题：{{theme}}',
  themeLight: '浅色',
  themeDark: '深色',
  themeSystem: '跟随系统',

  tunnelTitle: 'Cloudflare 隧道',
  tunnelEnabled: '启用隧道',
  tunnelToggle: '切换 cloudflared 隧道',
  enabled: '已启用',
  disabled: '已停用',
  tunnelToken: 'Cloudflared 令牌',

  currentVersion: '当前版本：{{version}}',
  latestVersion: '最新版本：{{version}}',
  openRelease: '打开发布页面',
  openReleaseFailed: '无法打开发布页面。',
};

export default settings;
