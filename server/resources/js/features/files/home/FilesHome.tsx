import { useState } from 'react'
import Box from '@mui/material/Box'
import { useT } from '@/i18n'
import { Page } from '@/ui/Page'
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
import { FolderIcon, LayoutGridIcon, ListIcon } from 'lucide-react'

export function FilesHome({ home }: { home: Home }) {
  const t = useT()
  const [filters, setFilters] = useState<Filters>(noFilters)
  const [grid, setGrid] = useState(false)
  const now = useNowSeconds()
  const entries = [...home.folders, ...home.files.map((file) => file.entry)]
  const { folders, files } = filterSuggestions(home, filters, now)
  return (
    <Page title={t('files.home.title')}>
      <Box>
        <Box sx={{ mb: 2 }}>
          <SearchBox />
          {entries.length > 0 ? (
            <Box sx={{ mt: 1.5 }}>
              <FilterChips flush places entries={entries} filters={filters} onChange={setFilters} />
            </Box>
          ) : null}
        </Box>
        {entries.length === 0 ? <EmptyState icon={FolderIcon} title={t('files.home.empty')} /> : (
          <>
            {isFiltering(filters) && folders.length === 0 && files.length === 0 ? (
              <EmptyState icon={FolderIcon} title={t('files.home.noMatches')} />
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
                    { id: 'list', icon: ListIcon, label: t('files.home.list'), selected: !grid },
                    { id: 'grid', icon: LayoutGridIcon, label: t('files.home.grid'), selected: grid },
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
    </Page>
  )
}
