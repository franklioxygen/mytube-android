import type { Translation } from '../../types';
import type en from '../en/downloads';

const downloads: Translation<typeof en> = {
  untitled: '下载 {{id}}',
  queueSummary: '进行中：{{active}} | 排队中：{{queued}}',
  showing: '已显示 {{shown}} 项，共 {{total}} 项…',
  historyAdminOnly: '只有管理员可以查看下载历史。',
  status: '状态：{{status}}',
  progress: '进度：{{progress}}',
  speed: '速度：{{speed}}',
  finished: '完成时间：{{time}}',

  statusActive: '进行中',
  statusQueued: '排队中',
  statusSuccess: '成功',
  statusFailed: '失败',
  statusPartial: '未完成',
  statusSkipped: '已跳过',
  statusDeleted: '已删除',
  statusPendingRetry: '等待重试',
  statusUnknown: '未知',
};

export default downloads;
