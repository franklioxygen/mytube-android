import type { Translation } from '../../types';
import type en from '../en/auth';

const auth: Translation<typeof en> = {
  signIn: '登录',
  tabAdmin: '管理员',
  tabVisitor: '访客',
  passwordPlaceholder: '密码 *',
  showPassword: '显示密码',
  hidePassword: '隐藏密码',
  retryIn: '{{seconds}} 秒后可重试',
  passwordLoginDisabled: '此服务器已停用密码登录。',
  signInImpossible:
    '无法通过本应用登录此服务器。服务器已停用密码登录，而本应用不支持通行密钥。如需使用本应用，请在浏览器中登录，并在“设置”中重新启用密码登录。',
  or: '或',
  passkeyLogin: '使用通行密钥登录',
  passkeysUnsupportedHint: '此服务器已启用通行密钥，但本应用或其运行环境不支持。',
  passkeyTitle: '通行密钥登录',
  passkeyNotSupported: '本应用或其运行环境不支持通行密钥。',
  passkeyCancelled: '通行密钥请求已取消。',
  passkeyFailedTitle: '通行密钥登录失败',
  passkeyFailedMessage: '请重试。',
  passkeyErrorTitle: '通行密钥错误',
  passkeyErrorFallback: '无法完成通行密钥登录',
  changeBackendTitle: '更改服务器地址？',
  changeBackendMessage: '此操作会退出登录，并从本设备移除已保存的服务器地址。',
  changeBackendConfirm: '更改',
};

export default auth;
