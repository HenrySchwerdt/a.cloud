import { call } from '@/http/client'
import type { CreateMailAddressRequest, MailAddressView } from '@/types/api'

export const addressApi = {
  create: (body: CreateMailAddressRequest) => call<MailAddressView>('post', '/admin/mail/addresses', body),
  remove: (id: number) => call<void>('delete', `/admin/mail/addresses/${id}`),
}
