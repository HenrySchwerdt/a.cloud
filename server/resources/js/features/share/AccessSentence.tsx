import { usePage } from '@inertiajs/react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import type { FileEntry } from '@/types/api'
import { useResource } from '@/http/resource'
import { loaders, sharesCache } from '@/http/resources'
import { useFormat, useT } from '@/i18n'
import { Icon } from '@/ui/Icon'
import { accessSummary } from './accessSummary'

export function AccessSentence({ entry }: { entry: FileEntry }) {
  const t = useT()
  const format = useFormat()
  const me = usePage().props.me
  const shares = useResource(sharesCache, String(entry.id), loaders.shares(entry.id))
  const open = shares.some((share) => share.grantee.kind === 'link')
  return (
    <Box role="status" sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mt: 2, mb: 1, px: 2, py: 1.5, borderRadius: '12px', backgroundColor: open ? 'primaryContainer.main' : 'surfaceContainer', color: open ? 'primaryContainer.contrastText' : 'text.primary' }}>
      <Icon name={open ? 'public' : shares.length > 0 ? 'group' : 'lock'} size={20} />
      <Box>
        <Typography variant="subtitle2">{t('share.summary.title')}</Typography>
        <Typography variant="body1">{accessSummary(entry.owner, entry.owner.id === me?.id, shares, t, format)}</Typography>
      </Box>
    </Box>
  )
}
