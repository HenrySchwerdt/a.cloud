import { router } from '@inertiajs/react'
import { VideoIcon } from 'lucide-react'
import { Button } from '@/ui/Button'
import { useMeetT } from './messages'

export function NewMeetingAction({ variant }: { variant: 'raised' | 'fab' }) {
  const t = useMeetT()
  return (
    <Button variant={variant} icon={VideoIcon} onClick={() => router.post('/meet', { title: '', lobby: true })}>
      {t('meet.new')}
    </Button>
  )
}
