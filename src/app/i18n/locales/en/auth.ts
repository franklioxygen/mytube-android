const auth = {
  signIn: 'Sign in',
  tabAdmin: 'ADMIN',
  tabVisitor: 'VISITOR USER',
  passwordPlaceholder: 'Password *',
  showPassword: 'Show password',
  hidePassword: 'Hide password',
  retryIn: 'Retry in {{seconds}}s',
  passwordLoginDisabled: 'Password login is disabled on this server.',
  signInImpossible:
    'You can’t sign in to this server from the app. Password login is disabled on the server, and this app does not support passkeys. To use the app, sign in from a web browser and turn password login back on in Settings.',
  or: 'OR',
  passkeyLogin: 'Login with Passkey',
  passkeysUnsupportedHint:
    'Passkeys are enabled on this server, but this app/runtime does not support passkeys.',
  passkeyTitle: 'Passkey sign-in',
  passkeyNotSupported: 'Passkey is not supported in this app/runtime.',
  passkeyCancelled: 'Passkey request was cancelled.',
  passkeyFailedTitle: 'Passkey sign-in failed',
  passkeyFailedMessage: 'Please try again.',
  passkeyErrorTitle: 'Passkey error',
  passkeyErrorFallback: 'Could not complete passkey sign-in',
  changeBackendTitle: 'Change backend URL?',
  changeBackendMessage:
    'This signs you out and removes the saved server address from this device.',
  changeBackendConfirm: 'Change',
};

export default auth;
