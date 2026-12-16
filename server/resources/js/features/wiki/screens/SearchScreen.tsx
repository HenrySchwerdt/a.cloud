import { Head, router } from '@inertiajs/react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useT } from '@/i18n'
import { EmptyState } from '@/ui/EmptyState'
import { FilterChip, Pressable } from '@/ui/kit'
import type { WikiPageHit, WikiSpaceView } from '@/types/api'
import { HitText } from './HitText'
import { ClockIcon, FolderIcon, SearchIcon, TagIcon } from 'lucide-react'

type Props = { query: string; hits: WikiPageHit[]; spaces: WikiSpaceView[]; label: string; space: number | null; days: number | null }

const DAYS = [1, 7, 30, 365]

export function SearchScreen({ query, hits, spaces, label, space, days }: Props) {
  const t = useT()
  const go = (change: Record<string, string | number | null>) => {
    const next: Record<string, string | number> = { q: query }
    const merged = { label, space, days, ...change }
    for (const [key, value] of Object.entries(merged)) if (value !== null && value !== '') next[key] = value
    router.get('/wiki/search', next, { preserveState: true })
  }
  const current = spaces.find((entry) => entry.id === space)
  return (
    <Box sx={{ maxWidth: 880, mx: 'auto', px: { xs: 2, md: 6 }, py: 4 }}>
      <Head title={t('wiki.nav.search')} />
      <Typography component="h1" variant="h5" sx={{ mb: 2 }}>
        {query ? t('wiki.search.results', { query }) : t('wiki.nav.search')}
      </Typography>
      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 3 }}>
        <FilterChip label={t('wiki.search.space')} icon={FolderIcon} value={current?.name ?? null} onClear={() => go({ space: null })} entries={spaces.map((entry) => ({ id: String(entry.id), label: `${entry.emoji} ${entry.name}`, onSelect: () => go({ space: entry.id }) }))} />
        <FilterChip label={t('wiki.search.date')} icon={ClockIcon} value={days ? t('wiki.search.lastDays', { n: days }) : null} onClear={() => go({ days: null })} entries={DAYS.map((n) => ({ id: String(n), label: t('wiki.search.lastDays', { n }), onSelect: () => go({ days: n }) }))} />
        {label ? <FilterChip label={t('wiki.labels')} icon={TagIcon} value={label} onClear={() => go({ label: '' })} entries={[]} /> : null}
      </Box>
      {hits.length === 0 ? <EmptyState icon={SearchIcon} title={t('wiki.search.empty')} body={t('wiki.search.empty.body')} /> : null}
      <Box component="ol" sx={{ listStyle: 'none', p: 0, m: 0, display: 'grid', gap: 2 }}>
        {hits.map((hit) => (
          <Box component="li" key={hit.id}>
            <Pressable href={`/wiki/pages/${hit.id}`} sx={{ display: 'block', textAlign: 'left', color: 'primary.main', '&:hover': { textDecoration: 'underline' } }}>
              <Typography variant="subtitle1">
                {hit.emoji} {hit.title}
              </Typography>
            </Pressable>
            <Typography variant="caption" color="text.secondary" component="div">
              {hit.spaceName}
              {hit.lastEditor ? ` · ${hit.lastEditor}` : ''}
            </Typography>
            <HitText text={hit.excerpt} />
          </Box>
        ))}
      </Box>
    </Box>
  )
}
