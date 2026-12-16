import { Head } from '@inertiajs/react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useFormat, useT } from '@/i18n'
import { Button } from '@/ui/Button'
import { EmptyState } from '@/ui/EmptyState'
import type { WikiNode, WikiSpaceView, WikiTrashEntry } from '@/types/api'
import { send } from '../data/api'
import { Section } from './Cards'
import { ArrowLeftIcon, Trash2Icon } from 'lucide-react'

type Props = { space: WikiSpaceView; trashed: WikiTrashEntry[]; archived: WikiTrashEntry[]; tree: WikiNode[] }

export function TrashScreen({ space, trashed, archived }: Props) {
  const t = useT()
  return (
    <Box sx={{ maxWidth: 800, mx: 'auto', px: { xs: 2, md: 6 }, py: 4 }}>
      <Head title={t('wiki.space.trash')} />
      <Button variant="text" icon={ArrowLeftIcon} href={space.homePageId ? `/wiki/pages/${space.homePageId}` : '/wiki'}>
        {space.name}
      </Button>
      <Typography component="h1" variant="h4" sx={{ fontWeight: 400, my: 2 }}>
        {t('wiki.space.trash')}
      </Typography>
      {trashed.length === 0 && archived.length === 0 ? <EmptyState icon={Trash2Icon} title={t('wiki.trash.empty')} body={t('wiki.trash.empty.body')} /> : null}
      {trashed.length > 0 ? (
        <Section title={t('wiki.trash.trashed')}>
          <Rows entries={trashed} purge />
        </Section>
      ) : null}
      {archived.length > 0 ? (
        <Section title={t('wiki.trash.archived')}>
          <Rows entries={archived} purge={false} />
        </Section>
      ) : null}
    </Box>
  )
}

function Rows({ entries, purge }: { entries: readonly WikiTrashEntry[]; purge: boolean }) {
  const t = useT()
  const format = useFormat()
  return (
    <>
      {entries.map((entry) => (
        <Box key={entry.id} sx={{ display: 'flex', alignItems: 'center', gap: 1.5, py: 0.75, borderBottom: 1, borderColor: 'divider' }}>
          <Typography component="span" sx={{ fontSize: 20 }}>
            {entry.emoji || '📄'}
          </Typography>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography noWrap>{entry.title}</Typography>
            <Typography variant="caption" color="text.secondary">
              {format.dateTime(entry.at)}
            </Typography>
          </Box>
          <Button variant="tonal" compact onClick={() => send('put', `/wiki/pages/${entry.id}/state`, { state: 'current' })}>
            {t('wiki.trash.restore')}
          </Button>
          {purge ? (
            <Button variant="danger" compact onClick={() => send('delete', `/wiki/pages/${entry.id}`)}>
              {t('wiki.trash.purge')}
            </Button>
          ) : null}
        </Box>
      ))}
    </>
  )
}
