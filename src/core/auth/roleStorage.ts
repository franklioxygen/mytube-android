/**
 * Persist auth role locally to improve cold-start role restoration.
 */

import { createKeyValueStorage } from '../storage/keyValueStorage';

export type StoredRole = 'admin' | 'visitor';

const ROLE_KEY = 'auth.role';

const storage = createKeyValueStorage('auth-storage');

export function getStoredRole(): StoredRole | null {
  const role = storage.getString(ROLE_KEY);
  return role === 'admin' || role === 'visitor' ? role : null;
}

export function setStoredRole(role: StoredRole | null): void {
  if (role == null) {
    storage.remove(ROLE_KEY);
    return;
  }
  storage.set(ROLE_KEY, role);
}
