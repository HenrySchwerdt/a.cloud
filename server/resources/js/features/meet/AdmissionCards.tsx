import { router } from '@inertiajs/react'
import type { GuestRequestView } from '@/types/api'
import { Avatar } from '@/ui/Avatar'
import { Button } from '@/ui/Button'
import { useMeetT } from './messages'
import styles from './call.module.css'

export function AdmissionCards({ code, requests }: { code: string; requests: GuestRequestView[] }) {
  const t = useMeetT()
  const decide = (id: number, admit: boolean) => router.put(`/meet/${code}/requests/${id}`, { admit }, { only: ['access'], preserveScroll: true, preserveState: true })
  if (requests.length === 0) return null
  return (
    <div className={styles.requests} role="status" aria-live="polite">
      {requests.map((request) => (
        <div key={request.id} className={styles.request}>
          <Avatar name={request.name} id={request.id} size={36} />
          <span className={styles.requestName}>{t('meet.request.one', { name: request.name })}</span>
          <Button variant="text" compact onClick={() => decide(request.id, false)}>
            {t('meet.request.deny')}
          </Button>
          <Button variant="filled" compact onClick={() => decide(request.id, true)}>
            {t('meet.request.admit')}
          </Button>
        </div>
      ))}
    </div>
  )
}
