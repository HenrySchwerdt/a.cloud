import { useState } from 'react'
import { Head } from '@inertiajs/react'
import Box from '@mui/material/Box'
import List from '@mui/material/List'
import ListItemButton from '@mui/material/ListItemButton'
import Typography from '@mui/material/Typography'
import { useFormat, useT } from '@/i18n'
import { Button } from '@/ui/Button'
import { Avatar } from '@/ui/Avatar'
import { Skeleton } from '@/ui/Skeleton'
import { useAsyncResult } from '@/ui/hooks/useAsyncResult'
import type { WikiNode, WikiPageView, WikiSpaceView, WikiVersionView } from '@/types/api'
import { navigate, wikiApi } from '../data/api'
import { canEdit } from '../model/context'
import { diffLines, linesOf, type Line } from '../model/diff'
import { ArrowLeftIcon } from 'lucide-react'

type Props = { page: WikiPageView; space: WikiSpaceView; versions: WikiVersionView[]; tree: WikiNode[]; crumbs: WikiNode[] }

async function compare(pageId: number, key: string): Promise<Line[]> {
  const [current, previous] = key.split(':').map(Number)
  const after = await wikiApi.version(pageId, current ?? 0)
  const before = previous ? await wikiApi.version(pageId, previous) : null
  return diffLines(before ? linesOf(before.model) : [], linesOf(after.model))
}

export function HistoryScreen({ page, versions }: Props) {
  const t = useT()
  const format = useFormat()
  const [chosen, setSelected] = useState<number | null>(null)
  const selected = chosen ?? versions[0]?.number ?? 0
  const index = versions.findIndex((entry) => entry.number === selected)
  const previous = versions[index + 1]?.number ?? 0
  const current = versions[index]
  const lines = useAsyncResult<Line[] | null>(selected ? `${selected}:${previous}` : null, (key) => compare(page.id, key), null, 0)
  return (
    <Box sx={{ display: 'flex', minHeight: '100%' }}>
      <Head title={`${page.title} – ${t('wiki.page.history')}`} />
      <Box sx={{ flex: 1, minWidth: 0, px: { xs: 2, md: 6 }, py: 4, maxWidth: 960 }}>
        <Button variant="text" icon={ArrowLeftIcon} href={`/wiki/pages/${page.id}`}>
          {t('wiki.history.back')}
        </Button>
        <Typography component="h1" variant="h5" sx={{ my: 2 }}>
          {t('wiki.history.title', { title: page.title })}
        </Typography>
        {current ? (
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            {t('wiki.history.compare', { number: current.number, previous: previous || '–' })}
          </Typography>
        ) : null}
        {lines === null ? <Skeleton height={160} /> : <Box role="region" aria-label={t('wiki.history.changes')} sx={{ display: 'grid', gap: 0.5 }}>{lines.map((line, position) => <DiffLine key={position} line={line} />)}</Box>}
      </Box>
      <Box component="aside" aria-label={t('wiki.page.history')} sx={{ width: 320, flex: 'none', borderLeft: 1, borderColor: 'divider', py: 2 }}>
        <List dense>
          {versions.map((entry) => (
            <ListItemButton key={entry.number} selected={entry.number === selected} onClick={() => setSelected(entry.number)} sx={{ gap: 1.5, alignItems: 'flex-start' }}>
              <Avatar name={entry.author?.name ?? '?'} id={entry.author?.id ?? 0} size={28} />
              <Box sx={{ minWidth: 0, flex: 1 }}>
                <Typography variant="body2" sx={{ fontWeight: 500 }}>
                  {t('wiki.history.version', { number: entry.number })}
                </Typography>
                <Typography variant="caption" color="text.secondary" component="div">
                  {entry.author?.name ?? t('wiki.person.removed')} · {format.dateTime(entry.createdAt)}
                </Typography>
                {entry.summary ? (
                  <Typography variant="caption" component="div">
                    {entry.summary}
                  </Typography>
                ) : null}
                {canEdit(page.role) && entry.number !== page.version ? (
                  <Button variant="text" compact onClick={(event) => {
                    event.stopPropagation()
                    navigate('post', `/wiki/pages/${page.id}/versions/${entry.number}/restore`, {})
                  }}>
                    {t('wiki.history.restore')}
                  </Button>
                ) : null}
              </Box>
            </ListItemButton>
          ))}
        </List>
      </Box>
    </Box>
  )
}

function DiffLine({ line }: { line: Line }) {
  const mark = line.kind === 'added' ? '+' : line.kind === 'removed' ? '−' : ' '
  return (
    <Box sx={{ display: 'flex', gap: 1.5, px: 1.5, py: 0.5, borderRadius: 1, bgcolor: line.kind === 'added' ? '#e6f4ea' : line.kind === 'removed' ? '#fce8e6' : 'transparent', color: line.kind === 'same' ? 'text.secondary' : '#1f1f1f', textDecoration: line.kind === 'removed' ? 'line-through' : 'none' }}>
      <span aria-hidden>{mark}</span>
      <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
        {line.text}
      </Typography>
    </Box>
  )
}
