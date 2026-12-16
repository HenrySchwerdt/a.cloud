import type { ReactNode } from 'react'
import Box from '@mui/material/Box'
import IconButton from '@mui/material/IconButton'
import Tooltip from '@mui/material/Tooltip'
import { useT } from '@/i18n'
import { Avatar } from '@/ui/Avatar'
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
  onShare: () => void
  onCopyLink: () => void
}

function HeaderIcon({ icon, label, onPress }: { icon: OfficeIconName; label: string; onPress: () => void }) {
  return (
    <Tooltip title={label}>
      <IconButton aria-label={label} onClick={onPress} sx={{ width: 40, height: 40, p: 0, color: 'text.primary' }}>
        <OfficeIcon name={icon} size={24} />
      </IconButton>
    </Tooltip>
  )
}

export function HeaderActions({ user, showHistory, compact, extra, onHistory, onComments, onShare, onCopyLink }: Props) {
  const t = useT()
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flex: 'none', mt: '2px' }}>
      {showHistory && !compact && onHistory ? <HeaderIcon icon="history" label={t('office.header.history')} onPress={onHistory} /> : null}
      {compact || !onComments ? null : <HeaderIcon icon="comment" label={t('office.header.comments')} onPress={onComments} />}
      {compact ? null : extra}
      <ShareSplit compact={compact} onShare={onShare} onCopyLink={onCopyLink} />
      <Box sx={{ ml: 0.5, mr: 0.5 }}>
        <Avatar name={user.name} id={user.id} size={32} label={user.name} />
      </Box>
    </Box>
  )
}
