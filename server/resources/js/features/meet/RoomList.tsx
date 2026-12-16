import { router } from '@inertiajs/react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import type { RoomView } from '@/types/api'
import { useFormat } from '@/i18n'
import { IconButton } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { Pressable } from '@/ui/kit'
import { copyLink } from '@/ui/hooks/clipboard'
import { notify } from '@/ui/hooks/snackbar'
import { useMeetT } from './messages'
import { CopyIcon, ExternalLinkIcon, VideoIcon } from 'lucide-react'

export function RoomList({ rooms }: { rooms: RoomView[] }) {
  const t = useMeetT()
  const format = useFormat()
  const copy = async (room: RoomView) => {
    if (await copyLink(room.link)) notify(t('meet.linkCopied'))
  }
  return (
    <Box component="section" aria-label={t('meet.recent')}>
      <Typography variant="h6" component="h2" sx={{ mb: 1 }}>
        {t('meet.recent')}
      </Typography>
      {rooms.length === 0 ? (
        <Typography color="text.secondary">{t('meet.recentEmpty')}</Typography>
      ) : (
        <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
          {rooms.map((room) => (
            <Box component="li" key={room.code} sx={{ display: 'flex', alignItems: 'center', gap: 1, borderBottom: 1, borderColor: 'divider' }}>
              <Pressable href={room.link} sx={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 2, py: 1.5, px: 1, borderRadius: 2 }}>
                <Icon icon={VideoIcon} />
                <Box sx={{ minWidth: 0 }}>
                  <Typography noWrap>{room.title || t('meet.untitled')}</Typography>
                  <Typography variant="body2" color="text.secondary" noWrap>
                    {room.code} · {t('meet.created', { when: format.dateTime(room.createdAt) })}
                  </Typography>
                </Box>
              </Pressable>
              <IconButton icon={CopyIcon} label={t('meet.copyLink')} onClick={() => void copy(room)} />
              <IconButton icon={ExternalLinkIcon} label={t('meet.open')} onClick={() => router.visit(room.link)} />
            </Box>
          ))}
        </Box>
      )}
    </Box>
  )
}
