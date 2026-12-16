import { useState } from 'react'
import Box from '@mui/material/Box'
import { Button } from '@/ui/Button'
import { TextField } from '@/ui/Fields'
import { projectsApi } from '../data/projectsApi'
import { act } from '../model/act'
import { mayAdminister } from '../model/meta'
import { useScope } from '../state/context'
import { SettingsColumns } from './SettingsColumns'
import { SettingsLists } from './SettingsLists'
import { SettingsMembers } from './SettingsMembers'
import { Block } from './SettingsParts'
import { SettingsWorkflow } from './SettingsWorkflow'

export function Settings() {
  const { t, project } = useScope()
  const [name, setName] = useState(project.name)
  const [description, setDescription] = useState(project.description)
  const admin = mayAdminister(project.role)
  return (
    <Box sx={{ p: 3, display: 'grid', gap: 2, maxWidth: 820 }}>
      <Block title={t('prj.settings.details')}>
        <TextField label={t('prj.project.name')} value={name} disabled={!admin} onChange={(event) => setName(event.target.value)} />
        <TextField label={t('prj.project.description')} value={description} disabled={!admin} onChange={(event) => setDescription(event.target.value)} />
        {admin ? (
          <Box sx={{ display: 'flex', gap: 1.5 }}>
            <Button variant="tonal" onClick={() => void act(() => projectsApi.updateProject(project.id, { name: name.trim(), description }))}>{t('prj.save')}</Button>
            <Button variant="text" onClick={() => void act(() => projectsApi.updateProject(project.id, { archived: !project.archived }))}>{project.archived ? t('prj.project.unarchive') : t('prj.project.archive')}</Button>
          </Box>
        ) : null}
      </Block>
      {admin ? (
        <>
          <SettingsMembers />
          <SettingsWorkflow />
          <SettingsColumns />
          <SettingsLists />
        </>
      ) : null}
    </Box>
  )
}
