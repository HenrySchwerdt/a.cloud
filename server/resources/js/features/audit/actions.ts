export const AUDIT_ACTIONS = [
  'auth.login',
  'login.pending',
  'session.end',
  'session.end_others',
  'account.password.change',
  'identity.confirmed',
  'two_factor.totp.enable',
  'two_factor.totp.disable',
  'two_factor.recovery.regenerate',
  'two_factor.passkey.add',
  'two_factor.passkey.remove',
  'webauthn.registration',
  'webauthn.authentication',
  'app_password.create',
  'app_password.grant',
  'app_password.revoke',
  'app_password.revoke_all',
  'office.create',
  'office.copy',
  'share.create',
  'share.update',
  'share.delete',
  'sso.provider.create',
  'sso.provider.update',
  'sso.provider.delete',
  'sso.identity.link',
  'sso.identity.unlink',
  'admin.user.create',
  'admin.user.update',
  'admin.user.delete',
  'admin.user.restore',
  'admin.user.purge',
  'admin.user.password_reset',
  'admin.user.second_factor_reset',
  'admin.group.create',
  'admin.group.delete',
  'admin.group.members',
  'admin.identity_settings.update',
  'admin.audit_settings.update',
] as const

export type AuditAction = (typeof AUDIT_ACTIONS)[number]

export const PERIODS = [
  { id: 'any', seconds: 0 },
  { id: 'day', seconds: 86_400 },
  { id: 'week', seconds: 7 * 86_400 },
  { id: 'month', seconds: 30 * 86_400 },
] as const

export function isAuditAction(value: string): value is AuditAction {
  return AUDIT_ACTIONS.some((action) => action === value)
}
