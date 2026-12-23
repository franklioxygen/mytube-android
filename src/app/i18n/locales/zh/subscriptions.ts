import type { Translation } from '../../types';
import type en from '../en/subscriptions';

const subscriptions: Translation<typeof en> = {
  loading: '正在加载订阅…',
  tasks: '任务',
  taskSummary:
    '进行中 {{active}} | 已暂停 {{paused}} | 已完成 {{completed}} | 已取消 {{cancelled}} | 未知 {{unknown}}',
  emptyTasks: '没有进行中的订阅任务。',
  emptySubscriptions: '未找到订阅。',
  untitledTask: '任务 {{id}}',

  status: '状态：{{status}}',
  statusActive: '进行中',
  statusPaused: '已暂停',
  statusCompleted: '已完成',
  statusCancelled: '已取消',
  statusUnknown: '未知',
  progress: '进度：{{percent}}%',
  failed: '失败：{{failed}}',
  updated: '更新时间：{{time}}',

  pausedYes: '已暂停：是',
  pausedNo: '已暂停：否',
  downloaded: '已下载：{{downloaded}}',
  lastCheck: '上次检查：{{time}}',
};

export default subscriptions;
