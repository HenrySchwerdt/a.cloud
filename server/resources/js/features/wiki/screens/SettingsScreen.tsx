import { Head } from '@inertiajs/react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useT } from '@/i18n'
import { Avatar } from '@/ui/Avatar'
import { Button, IconButton } from '@/ui/Button'
import { TextField } from '@/ui/Fields'
import { Icon } from '@/ui/Icon'
import { Select } from '@/ui/kit'
import type { WikiGrant, WikiRole, WikiSpaceView, WikiTemplate } from '@/types/api'
import { EmojiField } from '../dialogs/EmojiField'
import { PeoplePicker } from '../dialogs/PeoplePicker'
import { send } from '../data/api'
import { useDraft } from '../model/draft'
import { Section } from './Cards'
import { ArrowLeftIcon, Trash2Icon, UsersRoundIcon, XIcon } from 'lucide-react'

type Props = { space: WikiSpaceView; grants: WikiGrant[]; templates: WikiTemplate[] }

const ROLES: readonly WikiRole[] = ['view', 'comment', 'edit', 'admin']
type DefaultRole = WikiRole | 'none'

export function SettingsScreen({ space, grants, templates }: Props) {
  const t = useT()
  const initial: { name: string; description: string; emoji: string; fallback: DefaultRole } = { name: space.name, description: space.description, emoji: space.emoji, fallback: space.defaultRole ?? 'none' }
  const [{ name, description, emoji, fallback }, edit] = useDraft(initial)
  const roleOptions = ROLES.map((value) => ({ value, label: t(`wiki.role.${value}`) }))
  const save = () => send('put', `/wiki/spaces/${space.id}`, { key: space.key, name: name.trim(), description, emoji, color: space.color, defaultRole: fallback === 'none' ? null : fallback, starter: null, locale: null })
  const grant = (userId: number | null, groupId: number | null, role: WikiRole | null) => send('put', `/wiki/spaces/${space.id}/grants`, { userId, groupId, role })
  return (
    <Box sx={{ maxWidth: 800, mx: 'auto', px: { xs: 2, md: 6 }, py: 4 }}>
      <Head title={t('wiki.space.settings')} />
      <Button variant="text" icon={ArrowLeftIcon} href={space.homePageId ? `/wiki/pages/${space.homePageId}` : '/wiki'}>
        {space.name}
      </Button>
      <Typography component="h1" variant="h4" sx={{ fontWeight: 400, my: 2 }}>
        {t('wiki.space.settings')}
      </Typography>
      <Section title={t('wiki.settings.details')}>
        <Box sx={{ display: 'grid', gap: 2 }}>
          <Box sx={{ display: 'flex', gap: 1.5 }}>
            <EmojiField value={emoji} onChange={(value) => edit({ emoji: value })} />
            <TextField label={t('wiki.space.name')} value={name} onChange={(event) => edit({ name: event.target.value })} />
          </Box>
          <TextField label={t('wiki.space.description')} value={description} onChange={(event) => edit({ description: event.target.value })} />
          <Select label={t('wiki.settings.default')} value={fallback} width={260} options={[{ value: 'none', label: t('wiki.settings.default.none') }, ...roleOptions.slice(0, 3)]} onChange={(value) => edit({ fallback: value })} />
          <Box>
            <Button variant="filled" disabled={!name.trim()} onClick={save}>
              {t('wiki.save')}
            </Button>
          </Box>
        </Box>
      </Section>
      <Section title={t('wiki.settings.access')}>
        <Box sx={{ display: 'grid', gap: 1, mb: 2 }}>
          {grants.map((entry) => (
            <Box key={entry.id} sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
              {entry.userId !== null ? <Avatar name={entry.name} id={entry.userId} size={32} /> : <Icon icon={UsersRoundIcon} />}
              <Typography sx={{ flex: 1 }}>{entry.name}</Typography>
              <Select label={t('wiki.settings.roleFor', { name: entry.name })} value={entry.role} options={roleOptions} width={130} onChange={(role) => grant(entry.userId, entry.groupId, role)} />
              <IconButton icon={XIcon} label={t('wiki.settings.remove')} onClick={() => grant(entry.userId, entry.groupId, null)} />
            </Box>
          ))}
        </Box>
        <PeoplePicker exclude={(row) => grants.some((entry) => entry.userId === row.userId && entry.groupId === row.groupId)} onPick={(row) => grant(row.userId, row.groupId, 'view')} />
      </Section>
      <Section title={t('wiki.settings.templates')}>
        {templates.length === 0 ? <Typography color="text.secondary">{t('wiki.settings.templates.empty')}</Typography> : null}
        {templates.map((entry) => (
          <Box key={entry.id} sx={{ display: 'flex', alignItems: 'center', gap: 1.5, py: 0.5 }}>
            <Typography sx={{ flex: 1 }}>{entry.title}</Typography>
            <IconButton icon={Trash2Icon} label={t('wiki.settings.templates.delete')} onClick={() => send('delete', `/wiki/spaces/${space.id}/templates/${entry.id}`)} />
          </Box>
        ))}
      </Section>
      <Section title={t('wiki.settings.danger')}>
        <Button variant="danger" onClick={() => send('post', `/wiki/spaces/${space.id}/archive`, { on: !space.archived, emoji: null })}>
          {space.archived ? t('wiki.settings.unarchive') : t('wiki.settings.archive')}
        </Button>
      </Section>
    </Box>
  )
}
