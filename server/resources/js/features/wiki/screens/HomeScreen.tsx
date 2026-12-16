import { useState } from 'react'
import { Head } from '@inertiajs/react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useLocale, useT } from '@/i18n'
import { Button } from '@/ui/Button'
import { EmptyState } from '@/ui/EmptyState'
import type { WikiHome } from '@/types/api'
import { navigate } from '../data/api'
import { NewSpaceDialog } from '../dialogs/NewSpaceDialog'
import { RecentRow, Section, SpaceCard } from './Cards'
import { FolderIcon, PlusIcon } from 'lucide-react'

export function HomeScreen({ home }: { home: WikiHome }) {
  const t = useT()
  const locale = useLocale()
  const [creating, setCreating] = useState(false)
  const empty = home.spaces.length === 0
  const hasPersonal = home.spaces.some((space) => space.personal)
  return (
    <Box sx={{ maxWidth: 1040, mx: 'auto', px: { xs: 2, md: 6 }, py: 4 }}>
      <Head title={t('app.wiki')} />
      <Typography component="h1" variant="h4" sx={{ fontWeight: 400, mb: 3 }}>
        {t('wiki.home.title')}
      </Typography>
      {empty ? (
        <EmptyState
          icon={FolderIcon}
          title={t('wiki.home.empty')}
          body={t('wiki.home.empty.body')}
          action={
            <Box sx={{ display: 'flex', gap: 1 }}>
              <Button variant="filled" icon={PlusIcon} onClick={() => setCreating(true)}>
                {t('wiki.space.new')}
              </Button>
              <Button variant="tonal" onClick={() => navigate('post', '/wiki/personal', { locale })}>
                {t('wiki.space.personal.create')}
              </Button>
            </Box>
          }
        />
      ) : (
        <>
          {home.visited.length > 0 ? (
            <Section title={t('wiki.home.visited')}>
              {home.visited.map((item) => (
                <RecentRow key={item.id} item={item} />
              ))}
            </Section>
          ) : null}
          {home.starred.length > 0 ? (
            <Section title={t('wiki.home.starred')}>
              {home.starred.map((item) => (
                <RecentRow key={item.id} item={item} />
              ))}
            </Section>
          ) : null}
          <Section
            title={t('wiki.home.spaces')}
            action={
              <Box sx={{ display: 'flex', gap: 1 }}>
                {hasPersonal ? null : (
                  <Button variant="text" onClick={() => navigate('post', '/wiki/personal', { locale })}>
                    {t('wiki.space.personal.create')}
                  </Button>
                )}
                <Button variant="tonal" icon={PlusIcon} onClick={() => setCreating(true)}>
                  {t('wiki.space.new')}
                </Button>
              </Box>
            }
          >
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(2, 1fr)', lg: 'repeat(3, 1fr)' }, gap: 2 }}>
              {home.spaces.map((space) => (
                <SpaceCard key={space.id} space={space} />
              ))}
            </Box>
          </Section>
          <Section title={t('wiki.home.updated')}>
            {home.updated.length === 0 ? <Typography color="text.secondary">{t('wiki.home.updated.empty')}</Typography> : home.updated.map((item) => <RecentRow key={item.id} item={item} />)}
          </Section>
        </>
      )}
      {creating ? <NewSpaceDialog onClose={() => setCreating(false)} /> : null}
    </Box>
  )
}
