import { useState } from 'react'
import Box from '@mui/material/Box'
import Tab from '@mui/material/Tab'
import Tabs from '@mui/material/Tabs'
import Typography from '@mui/material/Typography'
import type { IssueDetailView } from '@/types/api'
import { RichField } from '@/features/richtext'
import { IconButton } from '@/ui/Button'
import { Menu, type MenuEntry } from '@/ui/Menu'
import { InlineInput } from '@/ui/kit'
import { copyLink } from '@/ui/hooks/clipboard'
import { notify } from '@/ui/hooks/snackbar'
import { projectsApi } from '../data/projectsApi'
import { act } from '../model/act'
import { goTo, issueUrl } from '../model/nav'
import { richLabels, richSource } from '../model/rich'
import { useScope } from '../state/context'
import { IssueComments } from './IssueComments'
import { IssueExtras } from './IssueExtras'
import { IssueFields } from './IssueFields'
import { IssueKey, TypeIcon } from './Glyphs'

type Props = { detail: IssueDetailView; panel: boolean }

export function IssuePanel({ detail, panel }: Props) {
  const { t, project, lookup, canEdit, open } = useScope()
  const [tab, setTab] = useState('comments')
  const issue = detail.issue
  const editable = canEdit && detail.mayEdit
  const remove: MenuEntry = { id: 'delete', label: t('prj.delete'), icon: 'delete', danger: true, onSelect: () => void act(() => projectsApi.remove(issue.id)).then((done) => { if (done !== null) goTo(`/projects/${project.key}/issues`) }) }
  const entries: MenuEntry[] = [
    { id: 'copy', label: t('prj.issue.copyLink'), icon: 'content_copy', onSelect: () => void copyLink(issueUrl(project.key, issue.key)).then(() => notify(t('prj.issue.linkCopied'))) },
    { id: 'watch', label: detail.watching ? t('prj.issue.unwatch') : t('prj.issue.watch'), icon: 'visibility', onSelect: () => void act(() => projectsApi.watch(issue.id, !detail.watching)) },
    ...(editable ? [remove] : []),
  ]
  return (
    <Box sx={{ px: panel ? 3 : 4, pb: 3, display: 'grid', gap: 2, maxWidth: panel ? undefined : 1100, mx: panel ? 0 : 'auto' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, height: 44, mx: panel ? -3 : 0, px: panel ? 3 : 0, borderBottom: panel ? 1 : 0, borderColor: 'divider' }}>
        <TypeIcon type={lookup.type(issue.typeId)} />
        <IssueKey value={issue.key} />
        {issue.parentKey ? <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>/ {issue.parentKey}</Typography> : null}
        <Box sx={{ flex: 1 }} />
        <Menu trigger={<IconButton small icon="more_vert" label={t('prj.more')} />} entries={entries} align="end" />
        {panel ? <IconButton small icon="open_in_new" label={t('prj.issue.openFull')} onClick={() => goTo(issueUrl(project.key, issue.key))} /> : null}
        {panel ? <IconButton small icon="close" label={t('prj.close')} onClick={() => open(null)} /> : null}
      </Box>
      <InlineInput key={issue.summary} label={t('prj.field.summary')} variant="title" defaultValue={issue.summary} readOnly={!editable} onBlur={(event) => { const value = (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement ? event.target.value : issue.summary).trim(); if (value && value !== issue.summary) void act(() => projectsApi.patch(issue.id, { summary: value })) }} />
      <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: panel ? 'minmax(0, 1fr)' : { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1fr) 320px' }, alignItems: 'start' }}>
        {panel ? <IssueFields detail={detail} /> : null}
        <Box sx={{ display: 'grid', gap: 2.5, minWidth: 0 }}>
          <Box>
            <Typography component="h3" sx={{ fontSize: 12, fontWeight: 600, color: 'text.secondary', mb: 0.5 }}>{t('prj.description')}</Typography>
            <RichField value={detail.description} version={issue.updatedAt} labels={richLabels(t, t('prj.description'))} source={richSource(t, project.id)} readOnly={!editable} onSave={async (description) => { await act(() => projectsApi.patch(issue.id, { description })) }} />
          </Box>
          <IssueExtras detail={detail} />
          <Tabs value={tab} onChange={(_event, next: string) => setTab(next)}>
            <Tab value="comments" label={`${t('prj.comments')} (${detail.comments.length})`} />
            <Tab value="activity" label={t('prj.activity')} />
          </Tabs>
          <IssueComments issueId={issue.id} comments={detail.comments} activity={detail.activity} mode={tab === 'activity' ? 'activity' : 'comments'} />
        </Box>
        {panel ? null : <IssueFields detail={detail} />}
      </Box>
    </Box>
  )
}
