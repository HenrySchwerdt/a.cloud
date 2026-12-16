import type { ReactNode } from 'react'
import Box from '@mui/material/Box'
import { useT } from '@/i18n'
import { Avatar } from '@/ui/Avatar'
import { ToolbarButton } from '@/ui/kit'
import { OfficeIcon, type OfficeIconName } from '../icons/OfficeIcon'
import { ShareSplit } from './ShareSplit'
import type { OfficeUser } from './types'

type Props = {
  user: OfficeUser
  showHistory: boolean
  compact: boolean
  extra?: ReactNode
  onHistory?: () => void
  onComments?: () => void
  onShare?: () => void
}

function HeaderIcon({ icon, label, onPress }: { icon: OfficeIconName; label: string; onPress: () => void }) {
  return <ToolbarButton icon={<OfficeIcon name={icon} size={24} />} label={label} onClick={onPress} />
}

export function HeaderActions({ user, showHistory, compact, extra, onHistory, onComments, onShare }: Props) {
  const t = useT()
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flex: 'none', mt: '2px' }}>
      {showHistory && !compact && onHistory ? <HeaderIcon icon="history" label={t('office.header.history')} onPress={onHistory} /> : null}
      {compact || !onComments ? null : <HeaderIcon icon="comment" label={t('office.header.comments')} onPress={onComments} />}
      {compact ? null : extra}
      {onShare ? <ShareSplit compact={compact} onShare={onShare} /> : null}
      <Box sx={{ ml: 0.5, mr: 0.5 }}>
        <Avatar name={user.name} id={user.id} size={32} label={user.name} />
      </Box>
    </Box>
  )
}
