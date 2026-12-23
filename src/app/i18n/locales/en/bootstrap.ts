const bootstrap = {
  title: 'Backend URL',
  subtitle: 'Enter your backend API URL to continue.',
  errorCleartext:
    'Use https:// for this address. http:// only works on your local network, for example http://192.168.1.50:5551.',
  errorInvalidUrl: 'Enter a valid URL like `http://host:5551/api` or `https://host/api`.',
  test: 'Test',
  saveAndContinue: 'Save and Continue',
  testOk: 'Server reachable!',
  testHttpError: 'Server returned HTTP {{status}}',
  testNotMyTube: 'This address answered, but not as a MyTube server.',
  testUnreachable: 'Cannot reach server: {{reason}}',
  testTimedOut: 'Timed out — check the URL and server.',
  unencryptedTitle: 'Unencrypted connection',
  unencryptedMessage:
    'This address uses http://, so your password and sign-in session are sent unencrypted. Others on the network could read them. Continue only if you trust the network between this device and the server, or use https:// instead.',
  saveAnyway: 'Save anyway',
};

export default bootstrap;
