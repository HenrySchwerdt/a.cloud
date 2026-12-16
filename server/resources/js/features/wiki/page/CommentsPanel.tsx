import { useState } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { usePage } from '@inertiajs/react'
import { useFormat, useT } from '@/i18n'
import { Avatar } from '@/ui/Avatar'
import { Button, IconButton } from '@/ui/Button'
import { InlineInput } from '@/ui/kit'
import { EmptyState } from '@/ui/EmptyState'
import type { WikiComment } from '@/types/api'
import { send } from '../data/api'
import { readAnchor, type Anchor } from '../model/anchors'
import { FolderSymlinkIcon, Trash2Icon, XIcon } from 'lucide-react'

type Props = { pageId: number; comments: readonly WikiComment[]; canComment: boolean; admin: boolean; draft: Anchor | null; active: number | null; onActive: (id: number | null) => void; onDraftDone: () => void; onClose: () => void }

export function CommentsPanel({ pageId, comments, canComment, admin, draft, active, onActive, onDraftDone, onClose }: Props) {
  const t = useT()
  const roots = comments.filter((comment) => comment.parentId === null)
  const open = roots.filter((comment) => comment.resolvedAt === null)
  const done = roots.filter((comment) => comment.resolvedAt !== null)
  const [showDone, setShowDone] = useState(false)
  return (
    <Box component="aside" aria-label={t('wiki.comments')} sx={{ width: 360, flex: 'none', borderLeft: 1, borderColor: 'divider', display: { xs: 'none', md: 'flex' }, flexDirection: 'column', position: 'sticky', top: 0, alignSelf: 'flex-start', maxHeight: '100vh', '@media print': { display: 'none' } }}>
      <Box sx={{ display: 'flex', alignItems: 'center', px: 2, py: 1 }}>
        <Typography variant="subtitle1" sx={{ flex: 1 }}>
          {t('wiki.comments')}
        </Typography>
        <IconButton small icon={XIcon} label={t('wiki.close')} onClick={onClose} />
      </Box>
      <Box sx={{ overflowY: 'auto', px: 2, pb: 2, display: 'grid', gap: 2, alignContent: 'start' }}>
        {canComment ? <Composer key={draft ? draft.quote : 'page'} pageId={pageId} parentId={null} anchor={draft} placeholder={draft ? t('wiki.comments.inline') : t('wiki.comments.add')} onDone={onDraftDone} /> : null}
        {open.length === 0 && !draft ? <EmptyState icon={FolderSymlinkIcon} title={t('wiki.comments.empty')} body={t('wiki.comments.empty.body')} /> : null}
        {open.map((root) => (
          <Thread key={root.id} root={root} replies={comments.filter((comment) => comment.parentId === root.id)} canComment={canComment} admin={admin} selected={active === root.id} onSelect={() => onActive(root.id)} />
        ))}
        {done.length > 0 ? (
          <Button variant="text" compact onClick={() => setShowDone(!showDone)}>
            {t('wiki.comments.resolved', { n: done.length })}
          </Button>
        ) : null}
        {showDone ? done.map((root) => <Thread key={root.id} root={root} replies={comments.filter((comment) => comment.parentId === root.id)} canComment={canComment} admin={admin} selected={false} onSelect={() => undefined} />) : null}
      </Box>
    </Box>
  )
}

function Thread({ root, replies, canComment, admin, selected, onSelect }: { root: WikiComment; replies: readonly WikiComment[]; canComment: boolean; admin: boolean; selected: boolean; onSelect: () => void }) {
  const t = useT()
  const anchor = readAnchor(root.anchor)
  const resolved = root.resolvedAt !== null
  return (
    <Box onClick={onSelect} sx={{ border: 1, borderColor: selected ? 'primary.main' : 'divider', borderRadius: 2, p: 1.5, display: 'grid', gap: 1, opacity: resolved ? 0.7 : 1 }}>
      {anchor ? (
        <Typography variant="caption" sx={{ borderLeft: 3, borderColor: '#f9ab00', pl: 1, color: 'text.secondary' }} noWrap>
          {anchor.quote}
        </Typography>
      ) : null}
      <Entry comment={root} admin={admin} />
      {replies.map((reply) => (
        <Entry key={reply.id} comment={reply} admin={admin} />
      ))}
      <Box sx={{ display: 'flex', gap: 1 }}>
        {canComment ? (
          <Button variant="text" compact onClick={() => send('put', `/wiki/comments/${root.id}`, { body: null, resolved: !resolved })}>
            {resolved ? t('wiki.comments.reopen') : t('wiki.comments.resolve')}
          </Button>
        ) : null}
      </Box>
      {canComment && !resolved ? <Composer pageId={0} parentId={root.id} anchor={null} placeholder={t('wiki.comments.reply')} onDone={() => undefined} /> : null}
    </Box>
  )
}

function Entry({ comment, admin }: { comment: WikiComment; admin: boolean }) {
  const t = useT()
  const format = useFormat()
  const { props } = usePage()
  const mine = comment.author !== null && comment.author.id === props.me?.id
  return (
    <Box sx={{ display: 'flex', gap: 1.5 }}>
      <Avatar name={comment.author?.name ?? '?'} id={comment.author?.id ?? 0} size={28} />
      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Typography variant="body2" sx={{ fontWeight: 500 }}>
          {comment.author?.name ?? t('wiki.person.removed')}{' '}
          <Typography component="span" variant="caption" color="text.secondary">
            {format.modified(comment.createdAt)}
          </Typography>
        </Typography>
        <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
          {comment.body}
        </Typography>
      </Box>
      {mine || admin ? <IconButton small icon={Trash2Icon} label={t('wiki.comments.delete')} onClick={() => send('delete', `/wiki/comments/${comment.id}`)} /> : null}
    </Box>
  )
}

function Composer({ pageId, parentId, anchor, placeholder, onDone }: { pageId: number; parentId: number | null; anchor: Anchor | null; placeholder: string; onDone: () => void }) {
  const t = useT()
  const [body, setBody] = useState('')
  const { props } = usePage<{ page?: { id: number } }>()
  const target = pageId || props.page?.id || 0
  const post = () => {
    if (!body.trim()) return
    send('post', `/wiki/pages/${target}/comments`, { parentId, body: body.trim(), anchor }, { onSuccess: () => {
      setBody('')
      onDone()
    } })
  }
  return (
    <Box sx={{ display: 'grid', gap: 1 }}>
      {anchor ? (
        <Typography variant="caption" sx={{ borderLeft: 3, borderColor: '#f9ab00', pl: 1, color: 'text.secondary' }} noWrap>
          {anchor.quote}
        </Typography>
      ) : null}
      <InlineInput label={placeholder} placeholder={placeholder} value={body} onChange={(event) => setBody(event.target.value)} multiline height={parentId === null ? 72 : 48} width="100%" />
      {parentId === null ? <Typography variant="caption" color="text.secondary">{t('wiki.comments.hint')}</Typography> : null}
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
        {anchor ? (
          <Button variant="text" compact onClick={onDone}>
            {t('wiki.cancel')}
          </Button>
        ) : null}
        <Button variant="filled" compact disabled={!body.trim()} onClick={post}>
          {t('wiki.comments.post')}
        </Button>
      </Box>
    </Box>
  )
}
