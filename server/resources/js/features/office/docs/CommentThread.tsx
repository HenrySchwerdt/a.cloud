import { useState } from 'react'
import { CheckIcon, PencilIcon, RotateCcwIcon, Trash2Icon } from 'lucide-react'
import { useT, useLocale } from '@/i18n'
import { Avatar } from '@/ui/Avatar'
import { Button, IconButton } from '@/ui/Button'
import { AutoTextarea } from '@/ui/AutoTextarea'
import { cn } from '@/ui/shadcn/utils'
import type { DocComment } from './wire'
import { commentText } from './engine/Extras'

type Props = {
  root: DocComment
  replies: DocComment[]
  quote: string | null
  me: string
  canEdit: boolean
  active: boolean
  onSelect: () => void
  onReply: (text: string) => void
  onResolve: (resolved: boolean) => void
  onDelete: () => void
  onDeleteReply: (id: string) => void
  onEdit: (id: string, text: string) => void
}

function Entry({ comment, locale, last, mine, onEdit }: { comment: DocComment; locale: string; last?: boolean; mine: boolean; onEdit: (id: string, text: string) => void }) {
  const t = useT()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const when = comment.date ? new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(comment.date)) : ''
  const save = () => {
    if (draft.trim() !== '') onEdit(comment.id, draft.trim())
    setEditing(false)
  }
  return (
    <div className={cn('grid gap-1', last ? '' : 'pb-3')}>
      <div className="flex items-center gap-2">
        <Avatar name={comment.author || '?'} size={24} />
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-medium">{comment.author}</div>
          <div className="text-xs text-muted-foreground">{when}</div>
        </div>
        {mine && !editing ? <IconButton small icon={PencilIcon} label={t('office.comments.edit')} onClick={() => (setDraft(commentText(comment.doc)), setEditing(true))} /> : null}
      </div>
      {editing ? (
        <div className="grid gap-2">
          <div className="rounded-md border border-input">
            <AutoTextarea autoFocus value={draft} rows={2} aria-label={t('office.comments.edit')} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => (event.key === 'Enter' && (event.metaKey || event.ctrlKey) ? save() : event.key === 'Escape' ? setEditing(false) : undefined)} />
          </div>
          <div className="flex justify-end gap-2">
            <Button compact onClick={() => setEditing(false)}>
              {t('office.comments.cancel')}
            </Button>
            <Button compact variant="tonal" disabled={draft.trim() === ''} onClick={save}>
              {t('office.comments.save')}
            </Button>
          </div>
        </div>
      ) : (
        <p className="text-base whitespace-pre-wrap break-words">{commentText(comment.doc)}</p>
      )}
    </div>
  )
}

export function CommentThread({ root, replies, quote, me, canEdit, active, onSelect, onReply, onResolve, onDelete, onDeleteReply, onEdit }: Props) {
  const t = useT()
  const locale = useLocale()
  const [draft, setDraft] = useState('')
  const [replying, setReplying] = useState(false)
  const send = () => {
    onReply(draft)
    setDraft('')
    setReplying(false)
  }
  return (
    <article aria-label={t('office.comments.thread', { author: root.author })} className={cn('grid gap-2 rounded-md border bg-card p-3', active ? 'border-primary' : 'border-border', root.resolved ? 'opacity-70' : '')}>
      <div onClick={onSelect} className="grid min-w-0 gap-2">
        {quote ? <span className="truncate border-l-2 border-border pl-2 text-sm text-muted-foreground">{quote}</span> : null}
        <Entry comment={root} locale={locale} last={replies.length === 0} mine={canEdit && root.author === me} onEdit={onEdit} />
      </div>
      {replies.map((reply, index) => (
        <div key={reply.id} className="grid gap-1 border-t border-border pt-3">
          <Entry comment={reply} locale={locale} last={index === replies.length - 1} mine={canEdit && reply.author === me} onEdit={onEdit} />
          {canEdit && reply.author === me ? (
            <div className="flex justify-end">
              <IconButton small icon={Trash2Icon} label={t('office.comments.deleteReply')} onClick={() => onDeleteReply(reply.id)} />
            </div>
          ) : null}
        </div>
      ))}
      {canEdit && replying ? (
        <div className="grid gap-2">
          <div className="rounded-md border border-input">
            <AutoTextarea autoFocus value={draft} rows={2} aria-label={t('office.comments.replyPlaceholder')} placeholder={t('office.comments.replyPlaceholder')} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => (event.key === 'Enter' && (event.metaKey || event.ctrlKey) ? send() : event.key === 'Escape' ? setReplying(false) : undefined)} />
          </div>
          <div className="flex justify-end gap-2">
            <Button compact onClick={() => setReplying(false)}>
              {t('office.comments.cancel')}
            </Button>
            <Button compact variant="tonal" disabled={draft.trim() === ''} onClick={send}>
              {t('office.comments.reply')}
            </Button>
          </div>
        </div>
      ) : canEdit ? (
        <div className="flex items-center gap-1">
          {root.resolved ? null : (
            <Button compact onClick={() => setReplying(true)}>
              {t('office.comments.reply')}
            </Button>
          )}
          <span className="flex-1" />
          <IconButton small icon={root.resolved ? RotateCcwIcon : CheckIcon} label={root.resolved ? t('office.comments.reopen') : t('office.comments.resolve')} onClick={() => onResolve(!root.resolved)} />
          {root.author === me ? <IconButton small icon={Trash2Icon} label={t('office.comments.delete')} onClick={onDelete} /> : null}
        </div>
      ) : null}
    </article>
  )
}
