import { useState } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import type { MentionPerson } from '@/types/api'
import { Avatar } from '@/ui/Avatar'
import { Button } from '@/ui/Button'
import { Select } from '@/ui/kit'
import { useLoadOnChange } from '@/ui/hooks/useLoadOnChange'
import { projectsApi } from '../data/projectsApi'
import { act, attempt } from '../model/act'
import { useScope } from '../state/context'
import { Block, ItemRow } from './SettingsParts'

const ROLES = ['admin', 'member', 'viewer'] as const

export function SettingsMembers() {
  const { t, project, config } = useScope()
  const [people, setPeople] = useState<MentionPerson[]>([])
  const [pick, setPick] = useState({ person: '', role: 'member' })
  const { person, role } = pick
  useLoadOnChange(String(project.id), () => void attempt(() => projectsApi.people(project.id, '')).then((found) => setPeople(found ?? [])))
  const roles = ROLES.map((r) => ({ value: r, label: t.by(`prj.role.${r}`), text: t.by(`prj.role.${r}`) }))
  return (
    <Block title={t('prj.settings.members')} hint={t('prj.settings.membersHint')}>
      {config.members.map((member) => (
        <ItemRow key={member.id} removeLabel={t('prj.member.remove')} onRemove={() => void act(() => projectsApi.removeMember(project.id, member.id))}>
          <Avatar name={member.name} id={member.userId ?? 0} size={28} />
          <Typography sx={{ fontSize: 14, flex: 1 }}>{member.name}{member.groupId ? ` · ${t('prj.member.group')}` : ''}</Typography>
          <Select label={t('prj.member.role')} value={member.role} width={150} pill options={roles} onChange={(next) => void act(() => projectsApi.setMember(project.id, { userId: member.userId ?? undefined, groupId: member.groupId ?? undefined, role: next }))} />
        </ItemRow>
      ))}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, pt: 1 }}>
        <Select label={t('prj.member.add')} value={person} width={260} options={[{ value: '', label: t('prj.member.choose'), text: t('prj.member.choose') }, ...people.map((p) => ({ value: String(p.id), label: p.displayName, text: p.displayName }))]} onChange={(value) => setPick({ ...pick, person: value })} />
        <Select label={t('prj.member.role')} value={role} width={150} options={roles} onChange={(value) => setPick({ ...pick, role: value })} />
        <Button variant="tonal" disabled={person === ''} onClick={() => void act(() => projectsApi.setMember(project.id, { userId: Number(person), role })).then(() => setPick({ ...pick, person: '' }))}>{t('prj.add')}</Button>
      </Box>
    </Block>
  )
}
