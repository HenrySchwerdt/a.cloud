import { useState } from 'react'
import { Head, router } from '@inertiajs/react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useT } from '@/i18n'
import { Button } from '@/ui/Button'
import { EmptyState } from '@/ui/EmptyState'
import { SearchInput } from '@/ui/kit'
import type { WikiSpaceView } from '@/types/api'
import { NewSpaceDialog } from '../dialogs/NewSpaceDialog'
import { Section, SpaceCard } from './Cards'
import { PlusIcon, SearchIcon } from 'lucide-react'

type Props = { spaces: WikiSpaceView[]; archived: WikiSpaceView[]; query: string }

export function SpacesScreen({ spaces, archived, query }: Props) {
  const t = useT()
  const [typed, setText] = useState<string | null>(null)
  const text = typed ?? query
  const [creating, setCreating] = useState(false)
  const starred = spaces.filter((space) => space.starred)
  const rest = spaces.filter((space) => !space.starred)
  return (
    <Box sx={{ maxWidth: 1040, mx: 'auto', px: { xs: 2, md: 6 }, py: 4 }}>
      <Head title={t('wiki.nav.spaces')} />
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 3 }}>
        <Typography component="h1" variant="h4" sx={{ fontWeight: 400, flex: 1 }}>
          {t('wiki.nav.spaces')}
        </Typography>
        <Button variant="filled" icon={PlusIcon} onClick={() => setCreating(true)}>
          {t('wiki.space.new')}
        </Button>
      </Box>
      <Box component="form" role="search" onSubmit={(event) => { event.preventDefault(); router.get('/wiki/spaces', { q: text }, { preserveState: true }) }} sx={{ mb: 3, px: 2, height: 44, borderRadius: 2, bgcolor: 'surfaceContainerHigh', display: 'flex', alignItems: 'center' }}>
        <SearchInput value={text} placeholder={t('wiki.spaces.filter')} onChange={(event) => setText(event.target.value)} slotProps={{ input: { 'aria-label': t('wiki.spaces.filter') } }} />
      </Box>
      {spaces.length === 0 ? <EmptyState icon={SearchIcon} title={t('wiki.spaces.empty')} body={t('wiki.spaces.empty.body')} /> : null}
      {starred.length > 0 ? (
        <Section title={t('wiki.home.starred')}>
          <Grid spaces={starred} />
        </Section>
      ) : null}
      {rest.length > 0 ? (
        <Section title={t('wiki.spaces.all')}>
          <Grid spaces={rest} />
        </Section>
      ) : null}
      {archived.length > 0 ? (
        <Section title={t('wiki.spaces.archived')}>
          <Grid spaces={archived} />
        </Section>
      ) : null}
      {creating ? <NewSpaceDialog onClose={() => setCreating(false)} /> : null}
    </Box>
  )
}

function Grid({ spaces }: { spaces: readonly WikiSpaceView[] }) {
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(2, 1fr)', lg: 'repeat(3, 1fr)' }, gap: 2 }}>
      {spaces.map((space) => (
        <SpaceCard key={space.id} space={space} />
      ))}
    </Box>
  )
}
