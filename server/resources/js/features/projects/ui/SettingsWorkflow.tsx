import { useState } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { Button } from '@/ui/Button'
import { Select, StatusChip } from '@/ui/kit'
import { projectsApi } from '../data/projectsApi'
import { act } from '../model/act'
import { CATEGORIES, categoryTone } from '../model/meta'
import { useScope } from '../state/context'
import { AddName, Block, ItemRow } from './SettingsParts'

export function SettingsWorkflow() {
  const { t, project, config, lookup } = useScope()
  const [pick, setPick] = useState<{ category: string; from: string; to?: string }>({ category: 'todo', from: 'any' })
  const { category, from } = pick
  const to = pick.to ?? String(config.statuses[0]?.id ?? '')
  const change = (body: Parameters<typeof projectsApi.configure>[1]) => void act(() => projectsApi.configure(project.id, body))
  const options = config.statuses.map((status) => ({ value: String(status.id), label: status.name, text: status.name }))
  return (
    <>
      <Block title={t('prj.settings.statuses')} hint={t('prj.settings.statusesHint')}>
        {config.statuses.map((status) => (
          <ItemRow key={status.id} removeLabel={t('prj.delete')} onRemove={() => change({ action: 'deleteStatus', id: status.id })}>
            <Typography sx={{ fontSize: 14, minWidth: 140 }}>{status.name}</Typography>
            <StatusChip label={t.by(`prj.cat.${status.category}`)} tone={categoryTone(status.category)} />
          </ItemRow>
        ))}
        <AddName label={t('prj.settings.statusName')} extra={<Select label={t('prj.settings.category')} value={category} width={170} options={CATEGORIES.map((c) => ({ value: c, label: t.by(`prj.cat.${c}`), text: t.by(`prj.cat.${c}`) }))} onChange={(value) => setPick({ ...pick, category: value })} />} onAdd={(name) => change({ action: 'addStatus', name, category })} />
      </Block>
      <Block title={t('prj.settings.transitions')} hint={t('prj.settings.transitionsHint')}>
        {config.transitions.map((transition) => (
          <ItemRow key={transition.id} removeLabel={t('prj.delete')} onRemove={() => change({ action: 'removeTransition', id: transition.id })}>
            <Typography sx={{ fontSize: 14 }}>{transition.fromStatusId === null ? t('prj.settings.anyStatus') : lookup.status(transition.fromStatusId)?.name}</Typography>
            <Typography sx={{ color: 'text.secondary' }}>→</Typography>
            <Typography sx={{ fontSize: 14 }}>{lookup.status(transition.toStatusId)?.name}</Typography>
          </ItemRow>
        ))}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, pt: 1 }}>
          <Select label={t('prj.settings.from')} value={from} width={170} options={[{ value: 'any', label: t('prj.settings.anyStatus'), text: t('prj.settings.anyStatus') }, ...options]} onChange={(value) => setPick({ ...pick, from: value })} />
          <Select label={t('prj.settings.to')} value={to} width={170} options={options} onChange={(value) => setPick({ ...pick, to: value })} />
          <Button variant="tonal" onClick={() => change({ action: 'addTransition', name: lookup.status(Number(to))?.name ?? '', fromStatusId: from === 'any' ? null : Number(from), toStatusId: Number(to) })}>{t('prj.add')}</Button>
        </Box>
      </Block>
    </>
  )
}
