import { i18n } from '../../../src/app/i18n';
import { createPasskeyAssertion } from '../../../src/core/auth/passkey';

const globals = globalThis as { navigator?: unknown };
const originalNavigator = globals.navigator;
const getCredential = jest.fn();

const bytes = (...values: number[]) => Uint8Array.from(values).buffer;
const credential = {
  id: 'cred',
  rawId: bytes(251, 255),
  type: 'public-key',
  response: {
    authenticatorData: bytes(1),
    clientDataJSON: bytes(1, 2, 3),
    signature: Uint8Array.from([0, 9, 9]).subarray(1),
  },
};

describe('createPasskeyAssertion', () => {
  beforeEach(() => {
    getCredential.mockReset().mockResolvedValue(credential);
    globals.navigator = { credentials: { get: getCredential } };
  });

  afterEach(async () => {
    globals.navigator = originalNavigator;
    await i18n.changeLanguage('en');
  });

  test('decodes the options and encodes the response as unpadded base64url', async () => {
    const result = await createPasskeyAssertion({
      challenge: '-_8',
      allowCredentials: [{ id: 'AQID', type: 'public-key' }],
    });

    const { publicKey } = getCredential.mock.calls[0][0];
    expect([...new Uint8Array(publicKey.challenge)]).toEqual([251, 255]);
    expect([...new Uint8Array(publicKey.allowCredentials[0].id)]).toEqual([1, 2, 3]);
    expect(result).toEqual({
      id: 'cred',
      rawId: '-_8',
      type: 'public-key',
      response: { authenticatorData: 'AQ', clientDataJSON: 'AQID', signature: 'CQk' },
    });
  });

  test('reports failures with a code and a message in the app language', async () => {
    await i18n.changeLanguage('es');

    await expect(createPasskeyAssertion({})).rejects.toMatchObject({
      code: 'PASSKEY_INVALID_OPTIONS',
      message: 'El servidor envió una solicitud de clave de acceso no válida.',
    });

    getCredential.mockResolvedValueOnce({ ...credential, rawId: undefined });
    await expect(createPasskeyAssertion({ challenge: 'AQ' })).rejects.toMatchObject({
      code: 'PASSKEY_INVALID_OPTIONS',
      message: 'La respuesta de la clave de acceso está incompleta (rawId).',
    });

    getCredential.mockRejectedValueOnce({ name: 'NotAllowedError', message: 'raw' });
    await expect(createPasskeyAssertion({ challenge: 'AQ' })).rejects.toMatchObject({
      code: 'PASSKEY_CANCELLED',
      message: 'Se canceló la solicitud de clave de acceso.',
    });

    globals.navigator = undefined;
    await expect(createPasskeyAssertion({ challenge: 'AQ' })).rejects.toMatchObject({
      code: 'PASSKEY_NOT_SUPPORTED',
      message: 'Esta aplicación o su entorno no admite claves de acceso.',
    });
  });
});
