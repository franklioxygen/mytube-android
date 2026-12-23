/**
 * Role gate: admin vs visitor. Visitors are read-only for most mutations.
 * Visitor cannot: delete video, update metadata, download trigger, subscribe/unsubscribe,
 * hooks/db/cookies admin actions. Backend also denies these; UI hides/disables via canMutate(role).
 */

export type Role = 'admin' | 'visitor' | null;

export function isAdmin(role: Role): boolean {
  return role === 'admin';
}

/**
 * True only for admin. Use to hide/disable mutating actions (delete, update,
 * download, settings write, hooks/db/cookies admin actions) for visitors.
 * When login is disabled server-side, null role is treated as writable.
 */
export function canMutate(role: Role, loginRequired: boolean = true): boolean {
  if (!loginRequired) return role !== 'visitor';
  return role === 'admin';
}
