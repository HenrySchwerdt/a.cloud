import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import type { IssueActivityView, IssueCommentView } from '@/types/api'
import { RichField } from '@/features/richtext'
import { Avatar } from '@/ui/Avatar'
import { IconButton } from '@/ui/Button'
import { projectsApi } from '../data/projectsApi'
import { act } from '../model/act'
import { useFormatter } from '../model/format'
import { richLabels, richSource } from '../model/rich'
import { useScope } from '../state/context'
import { Trash2Icon } from 'lucide-react'

type Props = { issueId: number; comments: IssueCommentView[]; activity: IssueActivityView[]; mode: 'comments' | 'activity' }

function Comment({ comment }: { comment: IssueCommentView }) {
  const { t, project, canEdit } = useScope()
  const format = useFormatter()
  const me = comment.authorId
  return (
    <Box sx={{ display: 'flex', gap: 1.5 }}>
      <Avatar name={comment.authorName ?? '?'} id={me ?? 0} size={32} />
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Typography sx={{ fontSize: 14, fontWeight: 500 }}>{comment.authorName ?? t('prj.deletedUser')}</Typography>
          <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>{format.dateTime(comment.createdAt)}{comment.editedAt ? ` · ${t('prj.comment.edited')}` : ''}</Typography>
          <Box sx={{ flex: 1 }} />
          {canEdit ? <IconButton small icon={Trash2Icon} label={t('prj.delete')} onClick={() => void act(() => projectsApi.deleteComment(comment.id))} /> : null}
        </Box>
        <RichField value={comment.body} version={`${comment.id}:${comment.editedAt ?? 0}`} labels={richLabels(t, t('prj.comment.field'))} source={richSource(t, project.id)} readOnly={!canEdit} onSave={async (body) => { if (body) await act(() => projectsApi.editComment(comment.id, { body })) }} />
      </Box>
    </Box>
  )
}

export function IssueComments({ issueId, comments, activity, mode }: Props) {
  const { t, project, canEdit } = useScope()
  const format = useFormatter()
  if (mode === 'activity') {
    return (
      <Box sx={{ display: 'grid', gap: 1 }}>
        {activity.map((entry) => (
          <Typography key={entry.id} sx={{ fontSize: 13, color: 'text.secondary' }}>
            <b>{entry.actorName ?? t('prj.deletedUser')}</b> {entry.field === 'created' ? t('prj.activity.created') : t('prj.activity.changed', { field: entry.field, from: entry.oldValue ?? '–', to: entry.newValue ?? '–' })} · {format.dateTime(entry.at)}
          </Typography>
        ))}
      </Box>
    )
  }
  return (
    <Box sx={{ display: 'grid', gap: 2 }}>
      {canEdit ? (
        <RichField value={null} version={comments.length} labels={richLabels(t, t('prj.comment.add'))} source={richSource(t, project.id)} resetOnSave onSave={async (body) => { if (body) await act(() => projectsApi.comment(issueId, { body })) }} />
      ) : null}
      {comments.length === 0 ? <Typography sx={{ fontSize: 14, color: 'text.secondary' }}>{t('prj.comment.none')}</Typography> : [...comments].reverse().map((comment) => <Comment key={comment.id} comment={comment} />)}
    </Box>
  )
}
