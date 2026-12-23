/**
 * Auth repository: passkey endpoints.
 */

import * as authEndpoints from '../api/endpoints/auth';
import type {
  LoginResponse,
  PasskeysExistsResponse,
  PasskeyAuthBeginResponse,
} from '../../types';

export const AuthRepository = {
  getPasskeysExists: (): Promise<PasskeysExistsResponse> =>
    authEndpoints.getPasskeysExists(),

  passkeysAuthenticate: (): Promise<PasskeyAuthBeginResponse> =>
    authEndpoints.passkeysAuthenticate(),

  passkeysAuthenticateVerify: (
    body: Record<string, unknown>,
    challenge: string
  ): Promise<LoginResponse> =>
    authEndpoints.passkeysAuthenticateVerify(body, challenge),
};
