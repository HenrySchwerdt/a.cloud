import { call } from '@/http/client'
import type { MailRelayTestView, MailRelayView, SaveMailRelayRequest } from '@/types/api'

export const relayApi = {
  save: (body: SaveMailRelayRequest) => call<MailRelayView>('put', '/admin/mail/relay', body),
  remove: () => call<void>('delete', '/admin/mail/relay'),
  test: (to: string) => call<MailRelayTestView>('post', '/admin/mail/relay/test', { to: to.trim() === '' ? null : to.trim() }),
}
