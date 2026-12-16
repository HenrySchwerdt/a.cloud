import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useT } from '@/i18n'
import { EmptyState } from '@/ui/EmptyState'
import { FileSuggestions } from './FileSuggestions'
import { FolderSuggestions } from './FolderSuggestions'
import type { FilesHome as Home } from './types'

export function FilesHome({ home }: { home: Home }) {
  const t = useT()
  const empty = home.folders.length === 0 && home.files.length === 0
  return (
    <Box sx={{ height: '100%', overflow: 'auto', px: { xs: 2, md: 4 }, pb: 4 }}>
      <Typography variant="h5" component="h1" sx={{ textAlign: 'center', pt: { xs: 3, md: 5 }, pb: { xs: 3, md: 5 } }}>
        {t('files.home.title')}
      </Typography>
      {empty ? (
        <EmptyState illustration="folder" title={t('files.home.empty')} />
      ) : (
        <>
          {home.folders.length > 0 ? (
            <Box component="section" aria-labelledby="home-folders" sx={{ mb: 4 }}>
              <Typography id="home-folders" variant="body1" sx={{ fontWeight: 450, color: 'text.secondary', mb: 1.5 }}>
                {t('files.home.folders')}
              </Typography>
              <FolderSuggestions folders={home.folders} />
            </Box>
          ) : null}
          {home.files.length > 0 ? (
            <Box component="section" aria-labelledby="home-files">
              <Typography id="home-files" variant="body1" sx={{ fontWeight: 450, color: 'text.secondary', mb: 1 }}>
                {t('files.home.files')}
              </Typography>
              <FileSuggestions files={home.files} />
            </Box>
          ) : null}
        </>
      )}
    </Box>
  )
}
