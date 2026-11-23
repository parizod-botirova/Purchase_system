/** Audit event names differ by backend (D2): NestJS emits PascalCase (`UserSignedIn`),
 * FastAPI emits dotted lowercase (`user.signed_in`), and some JS names omit the aggregate
 * prefix (`SignInFailed` vs `user.sign_in_failed`). To keep the audit screen identical
 * against either API, we map BOTH raw forms of every known event to one canonical key, then
 * localize that key (`audit.events.<key>`). Unknown events fall back to a de-cased string. */

function norm(raw: string): string {
  return raw.toLowerCase().replace(/[._\s]/g, '')
}

const CANON: Record<string, string> = {}
function reg(key: string, ...raws: string[]): void {
  for (const r of raws) CANON[norm(r)] = key
}

// FEAT-01 identity
reg('user_signed_in', 'UserSignedIn', 'user.signed_in')
reg('sign_in_failed', 'SignInFailed', 'user.sign_in_failed')
reg('user_locked', 'UserLocked', 'user.locked')
reg('password_changed', 'PasswordChanged', 'user.password_changed')
reg('password_reset', 'PasswordReset', 'user.password_reset')
reg('user_created', 'UserCreated', 'user.created')
reg('user_updated', 'UserUpdated', 'user.updated')
reg('user_status_changed', 'UserStatusChanged', 'user.status_changed')
reg('user_roles_changed', 'UserRolesChanged', 'user.roles_changed')
reg('role_created', 'RoleCreated', 'role.created')
reg('role_updated', 'RoleUpdated', 'role.updated')
reg('role_deleted', 'RoleDeleted', 'role.deleted')
reg('role_permissions_changed', 'RolePermissionsChanged', 'role.permissions_changed')
reg('delegation_created', 'DelegationCreated', 'delegation.created')
reg('delegation_revoked', 'DelegationRevoked', 'delegation.revoked')
// FEAT-02 organization
reg('organization_updated', 'OrganizationUpdated', 'organization.updated')
reg('department_created', 'DepartmentCreated', 'department.created')
reg('department_updated', 'DepartmentUpdated', 'department.updated')
reg('position_created', 'PositionCreated', 'position.created')
reg('position_updated', 'PositionUpdated', 'position.updated')
reg('calendar_day_changed', 'CalendarDayChanged', 'calendar.day_changed')

/** Canonical i18n key for a raw event name, or null if unknown. */
export function eventKey(raw: string): string | null {
  return CANON[norm(raw)] ?? null
}

/** Readable fallback for an unmapped event: `FooBarBaz`/`foo.bar_baz` → `Foo bar baz`. */
export function humanizeEvent(raw: string): string {
  const words = raw
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[._]/g, ' ')
    .toLowerCase()
    .trim()
  return words.charAt(0).toUpperCase() + words.slice(1)
}
