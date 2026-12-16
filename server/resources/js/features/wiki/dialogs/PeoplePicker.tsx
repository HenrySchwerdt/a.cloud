import { useState } from 'react'
import Box from '@mui/material/Box'
import List from '@mui/material/List'
import ListItemButton from '@mui/material/ListItemButton'
import Typography from '@mui/material/Typography'
import { httpApi } from '@/http/client'
import { useT } from '@/i18n'
import { Avatar } from '@/ui/Avatar'
import { TextField } from '@/ui/Fields'
import { Icon } from '@/ui/Icon'
import { useAsyncResult } from '@/ui/hooks/useAsyncResult'
import type { ShareTargets } from '@/types/api'
import { UsersRoundIcon } from 'lucide-react'

export type Grantee = { userId: number | null; groupId: number | null; name: string }

const NONE: ShareTargets = { people: [], groups: [] }

export function PeoplePicker({ onPick, exclude }: { onPick: (grantee: Grantee) => void; exclude: (grantee: Grantee) => boolean }) {
  const t = useT()
  const [query, setQuery] = useState('')
  const found = useAsyncResult(query.trim() ? query.trim() : null, (text) => httpApi.shareTargets(text), NONE)
  const rows: Grantee[] = [
    ...found.people.map((person) => ({ userId: person.id, groupId: null, name: person.displayName })),
    ...found.groups.map((group) => ({ userId: null, groupId: group.id, name: group.name })),
  ].filter((row) => !exclude(row))
  return (
    <Box>
      <TextField label={t('wiki.people.add')} value={query} onChange={(event) => setQuery(event.target.value)} autoComplete="off" />
      {query.trim() ? (
        <List dense aria-label={t('wiki.people.results')} sx={{ maxHeight: 200, overflowY: 'auto' }}>
          {rows.length === 0 ? (
            <Typography variant="body2" color="text.secondary" sx={{ px: 2, py: 1 }}>
              {t('wiki.people.none')}
            </Typography>
          ) : null}
          {rows.map((row) => (
            <ListItemButton
              key={`${row.userId ?? 'g'}-${row.groupId ?? 'u'}`}
              onClick={() => {
                onPick(row)
                setQuery('')
              }}
              sx={{ gap: 1.5 }}
            >
              {row.userId !== null ? <Avatar name={row.name} id={row.userId} size={28} /> : <Icon icon={UsersRoundIcon} />}
              <Typography variant="body2">{row.name}</Typography>
            </ListItemButton>
          ))}
        </List>
      ) : null}
    </Box>
  )
}
