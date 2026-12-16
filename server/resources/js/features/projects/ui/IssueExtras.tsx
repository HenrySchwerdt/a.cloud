import { useState } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import type { IssueDetailView } from '@/types/api'
import { Button, IconButton } from '@/ui/Button'
import { Dialog, DialogActions } from '@/ui/Dialog'
import { TextField } from '@/ui/Fields'
import { Select } from '@/ui/kit'
import { projectsApi } from '../data/projectsApi'
import { act } from '../model/act'
import { LINK_KINDS } from '../model/meta'
import { goTo, issueUrl } from '../model/nav'
import { useScope } from '../state/context'
import { openCreate } from '../state/create'
import { FileNodePicker } from '@/ui/FileNodePicker'
import { httpApi } from '@/http/client'
import { IssueKey, TypeIcon } from './Glyphs'
import { Icon } from '@/ui/Icon'
import { LockIcon, PaperclipIcon, PlusIcon, XIcon } from 'lucide-react'

function Section({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <Box sx={{ display: 'grid', gap: 0.5 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', minHeight: 32 }}>
        <Typography component="h3" sx={{ flex: 1, fontSize: 13, fontWeight: 500, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: '0.3px' }}>{title}</Typography>
        {action}
      </Box>
      {children}
    </Box>
  )
}

async function searchFiles(query: string) {
  return (await httpApi.suggest(query)).entries.filter((entry) => !entry.isDir)
}

function LinkDialog({ issueId, onClose }: { issueId: number; onClose: () => void }) {
  const { t } = useScope()
  const [kind, setKind] = useState<string>('relates')
  const [key, setKey] = useState('')
  const submit = async () => {
    if (await act(() => projectsApi.link(issueId, { issue: key.trim().toUpperCase(), kind }))) onClose()
  }
  return (
    <Dialog open onOpenChange={(next) => (next ? undefined : onClose())} title={t('prj.link.add')} width={420}>
      <Box sx={{ display: 'grid', gap: 2, pt: 1 }}>
        <Select field label={t('prj.link.kind')} value={kind} options={LINK_KINDS.map((k) => ({ value: k, label: t.by(`prj.link.${k}`), text: k }))} onChange={setKind} />
        <TextField label={t('prj.link.issue')} value={key} autoFocus onChange={(event) => setKey(event.target.value)} />
      </Box>
      <DialogActions>
        <Button variant="text" onClick={onClose}>{t('prj.cancel')}</Button>
        <Button variant="text" disabled={key.trim() === ''} onClick={() => void submit()}>{t('prj.add')}</Button>
      </DialogActions>
    </Dialog>
  )
}

export function IssueExtras({ detail }: { detail: IssueDetailView }) {
  const { t, project, lookup, canEdit } = useScope()
  const [linking, setLinking] = useState(false)
  const [attaching, setAttaching] = useState(false)
  const id = detail.issue.id
  const editable = canEdit && detail.mayEdit
  return (
    <Box sx={{ display: 'grid', gap: 2 }}>
      {detail.subtasks.length > 0 || editable ? (
        <Section title={t('prj.subtasks')} action={editable ? <IconButton small icon={PlusIcon} label={t('prj.subtask.add')} onClick={() => openCreate({ project: project.id, parent: id })} /> : null}>
          {detail.subtasks.map((task) => (
            <Box key={task.id} component="button" onClick={() => goTo(issueUrl(project.key, task.key))} sx={{ all: 'unset', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 1, py: 0.5, borderRadius: 1, '&:hover': { bgcolor: 'action.hover' } }}>
              <TypeIcon type={lookup.type(task.typeId)} size={16} />
              <IssueKey value={task.key} resolved={task.resolved} />
              <Typography noWrap sx={{ fontSize: 14, flex: 1 }}>{task.summary}</Typography>
              <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>{lookup.status(task.statusId)?.name}</Typography>
            </Box>
          ))}
        </Section>
      ) : null}
      <Section title={t('prj.links')} action={editable ? <IconButton small icon={PlusIcon} label={t('prj.link.add')} onClick={() => setLinking(true)} /> : null}>
        {detail.links.length === 0 ? <Typography sx={{ fontSize: 14, color: 'text.secondary' }}>{t('prj.link.none')}</Typography> : null}
        {detail.links.map((link) => (
          <Box key={link.id} sx={{ display: 'flex', alignItems: 'center', gap: 1, minHeight: 32 }}>
            <Typography sx={{ fontSize: 13, color: 'text.secondary', width: 110 }}>{t.by(`prj.link.${link.kind}${link.outward ? '' : '.in'}`)}</Typography>
            <Box component="button" onClick={() => goTo(issueUrl(link.other.split('-')[0] ?? project.key, link.other))} sx={{ all: 'unset', cursor: 'pointer', display: 'flex', gap: 1, minWidth: 0, flex: 1 }}>
              <IssueKey value={link.other} resolved={link.otherResolved} />
              <Typography noWrap sx={{ fontSize: 14 }}>{link.otherSummary}</Typography>
            </Box>
            {editable ? <IconButton small icon={XIcon} label={t('prj.link.remove')} onClick={() => void act(() => projectsApi.unlink(link.id))} /> : null}
          </Box>
        ))}
      </Section>
      <Section title={t('prj.attachments')} action={editable ? <IconButton small icon={PlusIcon} label={t('prj.attachment.add')} onClick={() => setAttaching(true)} /> : null}>
        {detail.attachments.length === 0 ? <Typography sx={{ fontSize: 14, color: 'text.secondary' }}>{t('prj.attachment.none')}</Typography> : null}
        {detail.attachments.map((file) => (
          <Box key={file.id} sx={{ display: 'flex', alignItems: 'center', gap: 1, minHeight: 32 }}>
            <Icon icon={file.accessible ? PaperclipIcon : LockIcon} size={18} />
            <Typography noWrap sx={{ fontSize: 14, flex: 1, color: file.accessible ? 'text.primary' : 'text.secondary' }}>{file.accessible ? file.name : t('prj.attachment.hidden')}</Typography>
            {file.accessible ? <Button variant="text" href={`/files/search?q=${encodeURIComponent(file.name ?? '')}&open=${file.nodeId}`}>{t('prj.attachment.open')}</Button> : null}
            {editable ? <IconButton small icon={XIcon} label={t('prj.attachment.remove')} onClick={() => void act(() => projectsApi.detach(file.id))} /> : null}
          </Box>
        ))}
      </Section>
      {linking ? <LinkDialog issueId={id} onClose={() => setLinking(false)} /> : null}
      {attaching ? <FileNodePicker search={searchFiles} title={t('prj.attachment.add')} placeholder={t('prj.attachment.search')} emptyText={t('prj.attachment.noMatch')} onClose={() => setAttaching(false)} onPick={(entry) => { setAttaching(false); void act(() => projectsApi.attach(id, entry.id)) }} /> : null}
    </Box>
  )
}
