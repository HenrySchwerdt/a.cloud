import Box from '@mui/material/Box'
import CardActionArea from '@mui/material/CardActionArea'
import Typography from '@mui/material/Typography'
import type { FileEntry } from '@/types/api'
import { useFormat, useT } from '@/i18n'
import { FileTypeIcon } from '@/ui/FileTypeIcon'

export function Continue({ entries }: { entries: FileEntry[] }) {
  const t = useT()
  const format = useFormat()
  return (
    <Box component="section" aria-labelledby="home-continue">
      <Typography id="home-continue" variant="body2" component="h2" sx={{ fontWeight: 500, color: 'text.secondary', mb: 1.5 }}>
        {t('home.continue')}
      </Typography>
      <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gridTemplateColumns: { xs: 'repeat(2, 1fr)', sm: 'repeat(3, 1fr)', lg: 'repeat(4, 1fr)' }, gap: 2 }}>
        {entries.slice(0, 8).map((entry) => (
          <li key={entry.id}>
            <CardActionArea href={entry.isDir ? `/files/folders/${entry.id}` : `/files/folders/${entry.id}?open=${entry.id}`} sx={{ borderRadius: 3, overflow: 'hidden', backgroundColor: 'surfaceContainer.main' }}>
              <Box sx={{ height: 112, display: 'grid', placeItems: 'center', backgroundColor: 'surfaceContainerHigh.main' }}>
                {entry.hasThumbnail ? <Box component="img" src={`/files/${entry.id}/thumbnail`} alt="" loading="lazy" sx={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <FileTypeIcon mime={entry.mime} name={entry.name} isDir={entry.isDir} shared={false} />}
              </Box>
              <Box sx={{ px: 1.5, py: 1.25 }}>
                <Typography variant="body1" noWrap sx={{ fontWeight: 450 }}>
                  {entry.name}
                </Typography>
                <Typography variant="body2" color="text.secondary" noWrap>
                  {format.modified(entry.modifiedAt)}
                </Typography>
              </Box>
            </CardActionArea>
          </li>
        ))}
      </Box>
    </Box>
  )
}
