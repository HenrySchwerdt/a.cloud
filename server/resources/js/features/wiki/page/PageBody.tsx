import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { RichEditor, type RichEngine } from '@/features/richtext'
import { useFormat, useT } from '@/i18n'
import { Icon } from '@/ui/Icon'
import { Pressable, StatusChip } from '@/ui/kit'
import type { WikiNode, WikiPageView, WikiSpaceView } from '@/types/api'
import { canComment, canEdit } from '../model/context'
import { coverBackground } from '../model/covers'
import { Labels } from './Labels'
import { Reactions } from './Reactions'
import { LockIcon } from 'lucide-react'

type Props = { page: WikiPageView; space: WikiSpaceView; rich: RichEngine; commenting: boolean; onComment: (quote: string, blockId: string | null) => void }

export function PageBody({ page, space, rich, commenting, onComment }: Props) {
  const t = useT()
  const format = useFormat()
  const cover = coverBackground(page.cover)
  return (
    <Box component="article" sx={{ maxWidth: 960, mx: 'auto', px: { xs: 2, md: 6 }, pt: cover ? 0 : 5, pb: 10 }}>
      {cover ? <Box aria-hidden sx={{ height: 140, background: cover, borderRadius: 2, mt: 3, mb: 2 }} /> : null}
      {page.emoji ? (
        <Typography component="div" sx={{ fontSize: 48, lineHeight: 1.2, mb: 0.5 }} aria-hidden>
          {page.emoji}
        </Typography>
      ) : null}
      <Typography component="h1" variant="h4" sx={{ fontWeight: 400, mb: 1, overflowWrap: 'anywhere' }}>
        {page.title || t('wiki.untitled')}
      </Typography>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap', color: 'text.secondary', mb: 2 }}>
        <Typography variant="body2">{t('wiki.page.owner', { name: page.owner.name })}</Typography>
        {page.lastEditor && page.lastEditedAt ? <Typography variant="body2">{t('wiki.page.edited', { name: page.lastEditor.name, when: format.modified(page.lastEditedAt) })}</Typography> : null}
        <Typography variant="body2">{t.plural('wiki.page.views', page.viewers)}</Typography>
        {page.restricted ? <StatusChip label={t('wiki.page.restricted')} icon={<Icon icon={LockIcon} size={16} />} /> : null}
        {space.archived ? <StatusChip label={t('wiki.space.archived')} /> : null}
        {page.hasDraft ? <StatusChip tone="warning" label={t('wiki.page.hasDraft')} /> : null}
      </Box>
      <Labels pageId={page.id} labels={page.labels} editable={canEdit(page.role)} />
      <Box sx={{ mt: 3 }}>
        <RichEditor rich={rich} editable={false} onComment={canComment(page.role) && commenting ? onComment : undefined} />
      </Box>
      <Box sx={{ mt: 4, display: 'grid', gap: 3, '@media print': { display: 'none' } }}>
        <Reactions pageId={page.id} reactions={page.reactions} />
        <Backlinks nodes={page.backlinks} />
      </Box>
    </Box>
  )
}

function Backlinks({ nodes }: { nodes: readonly WikiNode[] }) {
  const t = useT()
  if (nodes.length === 0) return null
  return (
    <Box component="section" aria-label={t('wiki.backlinks')}>
      <Typography variant="subtitle2" sx={{ mb: 0.5 }}>
        {t('wiki.backlinks')}
      </Typography>
      {nodes.map((node) => (
        <Pressable key={node.id} href={`/wiki/pages/${node.id}`} sx={{ display: 'block', textAlign: 'left', py: 0.25, color: 'primary.main', '&:hover': { textDecoration: 'underline' } }}>
          <Typography variant="body2">
            {node.emoji} {node.title}
          </Typography>
        </Pressable>
      ))}
    </Box>
  )
}
