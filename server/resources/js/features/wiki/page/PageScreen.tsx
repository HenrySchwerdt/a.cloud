import { Head } from '@inertiajs/react'
import Box from '@mui/material/Box'
import { useT } from '@/i18n'
import { useLoadOnChange } from '@/ui/hooks/useLoadOnChange'
import type { WikiComment, WikiNode, WikiPageView, WikiSpaceView } from '@/types/api'
import { anchorsOf, type Anchor } from '../model/anchors'
import { useDraft } from '../model/draft'
import { canComment } from '../model/context'
import { CommentsPanel } from './CommentsPanel'
import { PageBody } from './PageBody'
import { PageHeader } from './PageHeader'
import { useRichPage } from './useRichPage'

type Props = { page: WikiPageView; space: WikiSpaceView; tree: WikiNode[]; crumbs: WikiNode[]; comments: WikiComment[] }

export function PageScreen(props: Props) {
  return <Loaded key={`${props.page.id}:${props.page.version}`} {...props} />
}

function Loaded({ page, space, tree, crumbs, comments }: Props) {
  const t = useT()
  const [{ panel, draft, active }, edit] = useDraft<{ panel: boolean; draft: Anchor | null; active: number | null }>({ panel: false, draft: null, active: null })
  const children = tree.filter((node) => node.parentId === page.id).map((node) => ({ id: node.id, title: node.title, emoji: node.emoji }))
  const rich = useRichPage({
    model: page.model,
    editable: false,
    label: page.title,
    children,
    onAnchor: (id) => edit({ active: id, panel: true }),
  })
  const anchors = anchorsOf(comments, active)
  useLoadOnChange(JSON.stringify(anchors), () => rich?.setAnchors(anchors))
  const open = comments.filter((comment) => comment.parentId === null && comment.resolvedAt === null).length
  return (
    <Box sx={{ display: 'flex', minHeight: '100%' }}>
      <Head title={page.title || t('wiki.untitled')} />
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <PageHeader page={page} space={space} crumbs={crumbs} commentCount={open} panel={panel} onPanel={() => edit({ panel: !panel })} />
        {rich ? (
          <PageBody
            page={page}
            space={space}
            rich={rich}
            commenting
            onComment={(quote, blockId) => edit({ draft: { quote, blockId }, panel: true })}
          />
        ) : (
          <Box sx={{ p: 6 }}>{t('wiki.page.cannotOpen')}</Box>
        )}
      </Box>
      {panel ? <CommentsPanel pageId={page.id} comments={comments} canComment={canComment(page.role)} admin={page.role === 'admin'} draft={draft} active={active} onActive={(id) => edit({ active: id })} onDraftDone={() => edit({ draft: null })} onClose={() => edit({ panel: false })} /> : null}
    </Box>
  )
}
