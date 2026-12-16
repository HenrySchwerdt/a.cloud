import { useState } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useT } from '@/i18n'
import { EmptyState } from '@/ui/EmptyState'
import { useNowSeconds } from '@/ui/hooks/useNowSeconds'
import { DisclosureSection, SegmentedIcons } from '@/ui/kit'
import { FilterChips } from '../FilterChips'
import { SearchBox } from '../SearchBox'
import { isFiltering, noFilters, type Filters } from '../filters'
import { filterSuggestions } from './filterSuggestions'
import { FileSuggestions } from './FileSuggestions'
import { FolderSuggestions } from './FolderSuggestions'
import type { FilesHome as Home } from './types'

export function FilesHome({ home }: { home: Home }) {
  const t = useT()
  const [filters, setFilters] = useState<Filters>(noFilters)
  const [grid, setGrid] = useState(false)
  const now = useNowSeconds()
  const entries = [...home.folders, ...home.files.map((file) => file.entry)]
  const { folders, files } = filterSuggestions(home, filters, now)
  return (
    <Box sx={{ height: '100%', overflow: 'auto', px: { xs: 2, md: 4 }, pb: 4 }}>
      <Box sx={{ maxWidth: 1200, mx: 'auto' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', flexDirection: 'column', pt: { xs: 3, md: 5 }, pb: { xs: 3, md: 4 } }}>
          <Typography variant="h4" component="h1" sx={{ fontWeight: 400, fontSize: 30, textAlign: 'center', mb: 3 }}>
            {t('files.home.title')}
          </Typography>
          <SearchBox home />
          {entries.length > 0 ? (
            <Box sx={{ mt: 2 }}>
              <FilterChips centered places entries={entries} filters={filters} onChange={setFilters} />
            </Box>
          ) : null}
        </Box>
        {entries.length === 0 ? <EmptyState illustration="folder" title={t('files.home.empty')} /> : (
          <>
            {isFiltering(filters) && folders.length === 0 && files.length === 0 ? (
              <EmptyState illustration="folder" title={t('files.home.noMatches')} />
            ) : null}
            {folders.length > 0 ? (
              <DisclosureSection title={t('files.home.folders')}>
                <FolderSuggestions folders={folders} />
              </DisclosureSection>
            ) : null}
            {files.length > 0 ? (
              <DisclosureSection title={t('files.home.files')} actions={
                <SegmentedIcons
                  label={t('files.home.view')}
                  items={[
                    { id: 'list', icon: 'view_list', label: t('files.home.list'), selected: !grid },
                    { id: 'grid', icon: 'grid_view', label: t('files.home.grid'), selected: grid },
                  ]}
                  onPick={(id) => setGrid(id === 'grid')}
                />
              }>
                <FileSuggestions files={files} grid={grid} />
              </DisclosureSection>
            ) : null}
          </>
        )}
      </Box>
    </Box>
  )
}
