import { Suspense, useState } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useResource } from '@/http/resource'
import { loaders, targetsCache } from '@/http/resources'
import { Avatar } from '@/ui/Avatar'
import { IconButton } from '@/ui/Button'
import { InlineInput } from '@/ui/kit'
import { useEnv } from '../state/env'
import type { Guest } from '../state/editorDraft'
import { XIcon } from 'lucide-react'

type Props = { chosen: readonly Guest[]; onChange: (guests: Guest[]) => void }

function Matches({ query, chosen, onPick }: { query: string; chosen: readonly Guest[]; onPick: (person: Guest) => void }) {
  const { myEmail } = useEnv()
  const targets = useResource(targetsCache, query, loaders.targets(query))
  const known = new Set(chosen.map((person) => person.email.toLowerCase()))
  const matches = targets.people.filter((person) => person.username.toLowerCase() !== myEmail.toLowerCase() && !known.has(person.username.toLowerCase()))
  return (
    <>
      {matches.map((person) => (
        <Box key={person.id} component="button" type="button" onClick={() => onPick({ id: `user-${person.id}`, name: person.displayName, email: person.username })} sx={{ display: 'flex', alignItems: 'center', gap: 1.5, p: 1, border: 0, bgcolor: 'transparent', color: 'text.primary', textAlign: 'left', cursor: 'pointer', borderRadius: 1, '&:hover': { bgcolor: 'action.hover' } }}>
          <Avatar name={person.displayName} id={person.id} size={32} />
          <Box>
            <Typography variant="body1">{person.displayName}</Typography>
            <Typography variant="body2" color="text.secondary">{person.username}</Typography>
          </Box>
        </Box>
      ))}
    </>
  )
}

export function GuestPicker({ chosen, onChange }: Props) {
  const { t } = useEnv()
  const [query, setQuery] = useState('')
  const needle = query.trim()
  return (
    <Box component="aside" sx={{ display: 'flex', flexDirection: 'column', width: 360, maxWidth: '100%', pt: 3 }}>
      <Typography component="h2" variant="subtitle2" color="primary" sx={{ borderBottom: '1px solid', borderColor: 'divider', pb: 1.5, mb: 1.5 }}>{t('cal.guests')}</Typography>
      <InlineInput variant="filled" height={48} label={t('cal.guests.add')} placeholder={t('cal.guests.add')} value={query} onChange={(event) => setQuery(event.target.value)} />
      {needle !== '' ? (
        <Suspense fallback={null}>
          <Matches query={needle} chosen={chosen} onPick={(person) => { onChange([...chosen, person]); setQuery('') }} />
        </Suspense>
      ) : null}
      <Box sx={{ mt: 1 }}>
        {chosen.map((person) => (
          <Box key={person.email} sx={{ display: 'flex', alignItems: 'center', gap: 1.5, py: 0.5 }}>
            <Avatar name={person.name} id={0} size={32} />
            <Typography variant="body1" sx={{ flex: 1 }}>{person.name}</Typography>
            <IconButton small icon={XIcon} label={t('cal.guests.remove', { name: person.name })} onClick={() => onChange(chosen.filter((guest) => guest.email !== person.email))} />
          </Box>
        ))}
      </Box>
    </Box>
  )
}
