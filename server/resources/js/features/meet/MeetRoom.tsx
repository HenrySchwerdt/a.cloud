import { useState } from 'react'
import { router } from '@inertiajs/react'
import type { MeetAccess, RoomView } from '@/types/api'
import { AuthLayout } from '@/features/auth/light'
import { Button } from '@/ui/Button'
import type { MediaChoice } from '@/ui/hooks/useMediaPreview'
import { Call } from './Call'
import { GuestGate } from './GuestGate'
import { PreJoin } from './PreJoin'
import { useMeetT } from './messages'
import styles from './meet.module.css'

type Stage = 'prejoin' | 'call' | 'left'

const START: MediaChoice = { micId: '', camId: '', speakerId: '', micOn: true, camOn: true }

export function MeetRoom({ room, access }: { room: RoomView; access: MeetAccess }) {
  const t = useMeetT()
  const [stage, setStage] = useState<Stage>('prejoin')
  const [choice, setChoice] = useState<MediaChoice>(START)
  if (access.state !== 'ready') return <GuestGate room={room} access={access} />
  if (stage === 'call') return <Call room={room} access={access} choice={choice} onChoice={setChoice} onLeft={() => setStage('left')} />
  if (stage === 'left') {
    return (
      <AuthLayout title={t('meet.ended.title')}>
        <div className={styles.gate}>
          <Button variant="filled" onClick={() => setStage('prejoin')}>
            {t('meet.ended.rejoin')}
          </Button>
          <Button variant="text" onClick={() => router.visit(access.signedIn ? '/meet' : '/login')}>
            {t('meet.ended.home')}
          </Button>
        </div>
      </AuthLayout>
    )
  }
  return <PreJoin room={room} access={access} choice={choice} onChange={setChoice} onJoin={() => setStage('call')} />
}
