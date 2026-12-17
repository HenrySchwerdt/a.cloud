import type { MessageKey, Translator } from '@/i18n'

export const ACTION_SUMMARIES: Record<string, MessageKey | undefined> = {
  'files.share.link': 'iam.action.files.share.link',
  'iam.manage': 'iam.action.iam.manage',
  'wiki.space.view': 'iam.action.wiki.space.view',
  'wiki.page.view': 'iam.action.wiki.page.view',
  'wiki.page.comment': 'iam.action.wiki.page.comment',
  'wiki.page.edit': 'iam.action.wiki.page.edit',
  'wiki.page.restrict': 'iam.action.wiki.page.restrict',
  'wiki.space.manage': 'iam.action.wiki.space.manage',
  'wiki.comment.moderate': 'iam.action.wiki.comment.moderate',
  'projects.project.view': 'iam.action.projects.project.view',
  'projects.issue.edit': 'iam.action.projects.issue.edit',
  'projects.project.administer': 'iam.action.projects.project.administer',
  'projects.comment.moderate': 'iam.action.projects.comment.moderate',
  'chat.room.read': 'iam.action.chat.room.read',
  'chat.room.send': 'iam.action.chat.room.send',
  'chat.room.moderate': 'iam.action.chat.room.moderate',
  'calls.room.join': 'iam.action.calls.room.join',
  'calls.room.host': 'iam.action.calls.room.host',
  'mail.mailbox.read': 'iam.action.mail.mailbox.read',
  'mail.mailbox.send': 'iam.action.mail.mailbox.send',
  'mail.mailbox.manage': 'iam.action.mail.mailbox.manage',
  'collections.items.read': 'iam.action.collections.items.read',
  'collections.items.write': 'iam.action.collections.items.write',
  'collections.sharing.manage': 'iam.action.collections.sharing.manage',
  'files.node.read': 'iam.action.files.node.read',
  'files.node.update': 'iam.action.files.node.update',
  'files.node.create': 'iam.action.files.node.create',
  'files.node.delete': 'iam.action.files.node.delete',
  'files.node.share': 'iam.action.files.node.share',
  'files.share.federated': 'iam.action.files.share.federated',
  'calls.room.start': 'iam.action.calls.room.start',
  'calls.guest.admit': 'iam.action.calls.guest.admit',
  'office.doc.view': 'iam.action.office.doc.view',
  'office.doc.comment': 'iam.action.office.doc.comment',
  'office.doc.edit': 'iam.action.office.doc.edit',
}

export const ROLE_SUMMARIES: Record<string, MessageKey | undefined> = {
  'site.user': 'iam.role.site.user',
  'site.admin': 'iam.role.site.admin',
  'wiki.view': 'iam.role.wiki.view',
  'wiki.comment': 'iam.role.wiki.comment',
  'wiki.edit': 'iam.role.wiki.edit',
  'wiki.admin': 'iam.role.wiki.admin',
  'projects.viewer': 'iam.role.projects.viewer',
  'projects.member': 'iam.role.projects.member',
  'projects.admin': 'iam.role.projects.admin',
  'chat.member': 'iam.role.chat.member',
  'chat.moderator': 'iam.role.chat.moderator',
  'calls.participant': 'iam.role.calls.participant',
  'calls.host': 'iam.role.calls.host',
  'mail.reader': 'iam.role.mail.reader',
  'mail.sender': 'iam.role.mail.sender',
  'mail.owner': 'iam.role.mail.owner',
  'collections.busy': 'iam.role.collections.busy',
  'collections.view': 'iam.role.collections.view',
  'collections.edit': 'iam.role.collections.edit',
  'collections.manage': 'iam.role.collections.manage',
  'collections.owner': 'iam.role.collections.owner',
  'files.viewer': 'iam.role.files.viewer',
  'files.editor': 'iam.role.files.editor',
  'files.full': 'iam.role.files.full',
}

export function actionSummary(t: Translator, id: string, fallback: string): string {
  const key = ACTION_SUMMARIES[id]
  return key ? t(key) : fallback
}

export function roleSummary(t: Translator, app: string, name: string, fallback: string): string {
  const key = ROLE_SUMMARIES[`${app}.${name}`]
  return key ? t(key) : fallback
}
