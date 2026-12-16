import { useState } from 'react'
import { useT } from '@/i18n'
import { notify } from '@/ui/hooks/snackbar'
import type { SaveStatus } from '../port/types'
import { ConflictDialog } from './ConflictDialog'

type Props = {
  status: SaveStatus
  name: string
  saveCopy: (name: string) => Promise<string>
  reload: () => void
}

type Phase = 'asking' | 'copying' | 'copied' | 'dismissed'

export function ConflictHost({ status, name, saveCopy, reload }: Props) {
  const t = useT()
  const [phase, setPhase] = useState<Phase>('asking')
  if (phase === 'dismissed') return null
  const copy = async () => {
    setPhase('copying')
    try {
      const saved = await saveCopy(t('office.conflict.copyName', { name }))
      notify(t('office.conflict.copied', { name: saved }))
      setPhase('copied')
    } catch {
      notify(t('office.conflict.copyFailed'), { tone: 'error' })
      setPhase('asking')
    }
  }
  return <ConflictDialog status={status} busy={phase === 'copying'} canReload={phase === 'copied'} onCopy={copy} onReload={reload} onKeep={() => setPhase('dismissed')} />
}
