import { call } from '@/http/client'
import type { MailComposeFields, MailDraftSaved, MailFlagRequest, MailMoveRequest, MailboxView } from '@/types/api'

export const mailApi = {
  flag: (body: MailFlagRequest) => call<void>('post', '/mail/messages/flags', body),
  move: (body: MailMoveRequest) => call<void>('post', '/mail/messages/move', body),
  createFolder: (name: string) => call<MailboxView>('post', '/mail/folders', { name }),
  renameFolder: (id: number, name: string) => call<MailboxView>('put', `/mail/folders/${id}`, { name }),
  deleteFolder: (id: number) => call<void>('delete', `/mail/folders/${id}`),
  send: (form: FormData) => call<void>('post', '/mail/send', form),
  saveDraft: (form: FormData) => call<MailDraftSaved>('post', '/mail/drafts', form),
}

export function composeForm(fields: MailComposeFields, files: File[]): FormData {
  const form = new FormData()
  form.append('fields', JSON.stringify(fields))
  files.forEach((file) => form.append('files[]', file))
  return form
}
