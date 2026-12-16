import { usePage } from '@inertiajs/react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import type { FileEntry } from '@/types/api'
import { useResource } from '@/http/resource'
import { loaders, sharesCache } from '@/http/resources'
import { useFormat, useT } from '@/i18n'
import { Icon } from '@/ui/Icon'
import { accessSummary } from './accessSummary'
import { GlobeIcon, LockIcon, UsersIcon } from 'lucide-react'

export function AccessSentence({ entry }: { entry: FileEntry }) {
  const t = useT()
  const format = useFormat()
  const me = usePage().props.me
  const shares = useResource(sharesCache, String(entry.id), loaders.shares(entry.id))
  const open = shares.some((share) => share.grantee.kind === 'link')
  return (
    <Box role="status" sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mt: 2, mb: 1, px: 2, py: 1.5, borderRadius: 2, border: '1px solid', borderColor: open ? 'primary.main' : 'divider', backgroundColor: 'background.paper', color: 'text.primary' }}>
      <Icon icon={open ? GlobeIcon : shares.length > 0 ? UsersIcon : LockIcon} size={20} />
      <Box>
        <Typography variant="subtitle2">{t('share.summary.title')}</Typography>
        <Typography variant="body1">{accessSummary(entry.owner, entry.owner.id === me?.id, shares, t, format)}</Typography>
      </Box>
    </Box>
  )
}
