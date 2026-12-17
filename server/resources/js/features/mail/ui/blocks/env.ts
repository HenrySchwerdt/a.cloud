import { withQuery } from '@/http/url'
import type { MailRef } from '@/types/api'
import type { Rgb } from './contrast'

export type BlockEnv = { theme: 'light' | 'dark'; background: Rgb; remote: boolean; message: MailRef }

export function remoteUrl(message: MailRef, src: string): string {
  return withQuery(`/mail/messages/${message.mailboxId}/${message.uid}/remote`, { src })
}
