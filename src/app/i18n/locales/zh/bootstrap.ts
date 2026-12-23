import type { Translation } from '../../types';
import type en from '../en/bootstrap';

const bootstrap: Translation<typeof en> = {
  title: '服务器地址',
  subtitle: '请输入服务器的 API 地址以继续。',
  errorCleartext: '此地址请使用 https://。http:// 仅适用于本地网络，例如 http://192.168.1.50:5551。',
  errorInvalidUrl: '请输入有效的地址，例如 `http://host:5551/api` 或 `https://host/api`。',
  test: '测试',
  saveAndContinue: '保存并继续',
  testOk: '服务器连接成功！',
  testHttpError: '服务器返回 HTTP {{status}}',
  testNotMyTube: '此地址有响应，但不是 MyTube 服务器。',
  testUnreachable: '无法连接到服务器：{{reason}}',
  testTimedOut: '连接超时，请检查地址和服务器。',
  unencryptedTitle: '未加密的连接',
  unencryptedMessage:
    '此地址使用 http://，您的密码和登录会话将以未加密的方式发送，网络中的其他人可能会读取到。仅当您信任本设备与服务器之间的网络时才继续，否则请改用 https://。',
  saveAnyway: '仍要保存',
};

export default bootstrap;
