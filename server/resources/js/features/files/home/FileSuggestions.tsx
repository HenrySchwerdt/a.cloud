import { Link, usePage } from '@inertiajs/react'
import Box from '@mui/material/Box'
import { TileButton } from '@/ui/kit'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import Typography from '@mui/material/Typography'
import { useLocale } from '@/i18n/locale'
import { useT } from '@/i18n'
import { Avatar } from '@/ui/Avatar'
import { FileTypeIcon } from '@/ui/FileTypeIcon'
import { Icon } from '@/ui/Icon'
import { useNowSeconds } from '@/ui/hooks/useNowSeconds'
import { entryHref, openEntry } from '../openEntry'
import { reasonText } from './reason'
import type { Suggestion } from './types'
import { UsersIcon } from 'lucide-react'

const headSx = { fontWeight: 450, color: 'text.secondary', borderBottom: '1px solid', borderColor: 'divider', height: 36, py: 0 } as const
const cellSx = { height: 40, py: 0, borderColor: 'divider' } as const

export function FileSuggestions({ files, grid = false }: { files: readonly Suggestion[]; grid?: boolean }) {
  const t = useT()
  const locale = useLocale()
  const me = usePage().props.me
  const now = new Date(useNowSeconds() * 1000)
  if (grid) {
    return (
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(220px, 100%), 1fr))', gap: 2 }}>
        {files.map((suggestion) => (
          <TileButton key={suggestion.entry.id} onClick={() => openEntry(suggestion.entry)} outlined>
            <FileTypeIcon mime={suggestion.entry.mime} name={suggestion.entry.name} isDir={false} />
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="subtitle2" noWrap>{suggestion.entry.name}</Typography>
              <Typography variant="body2" color="text.secondary" noWrap>{reasonText(suggestion, t, locale, now)}</Typography>
            </Box>
          </TileButton>
        ))}
      </Box>
    )
  }
  return (
    <Table size="small" aria-label={t('files.home.files')}>
      <TableHead>
        <TableRow>
          <TableCell sx={headSx}>{t('files.col.name')}</TableCell>
          <TableCell sx={{ ...headSx, display: { xs: 'none', md: 'table-cell' } }}>{t('files.home.col.reason')}</TableCell>
          <TableCell sx={{ ...headSx, display: { xs: 'none', sm: 'table-cell' } }}>{t('files.home.col.owner')}</TableCell>
          <TableCell sx={{ ...headSx, display: { xs: 'none', lg: 'table-cell' } }}>{t('files.col.place')}</TableCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {files.map((suggestion) => {
          const { entry } = suggestion
          return (
            <TableRow key={entry.id} hover onClick={() => openEntry(entry)} sx={{ cursor: 'default', '&:hover': { backgroundColor: 'action.hover' } }}>
              <TableCell sx={cellSx}>
                <Link href={entryHref(entry)} onClick={(event) => event.stopPropagation()} style={{ display: 'flex', alignItems: 'center', gap: 16, minWidth: 0, color: 'inherit', textDecoration: 'none' }}>
                  <FileTypeIcon mime={entry.mime} name={entry.name} isDir={false} shared={entry.isShared} />
                  <Typography variant="body1" noWrap sx={{ fontWeight: 450 }}>
                    {entry.name}
                  </Typography>
                  {entry.isShared ? <Box component="span" sx={{ display: 'inline-flex', flex: 'none', color: 'text.secondary' }}><Icon icon={UsersIcon} size={16} /></Box> : null}
                </Link>
              </TableCell>
              <TableCell sx={{ ...cellSx, display: { xs: 'none', md: 'table-cell' } }}>
                <Typography variant="body1" color="text.secondary" noWrap>
                  {reasonText(suggestion, t, locale, now)}
                </Typography>
              </TableCell>
              <TableCell sx={{ ...cellSx, display: { xs: 'none', sm: 'table-cell' } }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                  <Avatar name={entry.owner.displayName} id={entry.owner.id} size={24} />
                  <Typography variant="body1" color="text.secondary" noWrap>
                    {entry.owner.id === me?.id ? t('files.owner.me') : entry.owner.displayName}
                  </Typography>
                </Box>
              </TableCell>
              <TableCell sx={{ ...cellSx, display: { xs: 'none', lg: 'table-cell' } }}>
                <Typography variant="body1" color="text.secondary" noWrap>{entry.place?.name ?? ''}</Typography>
              </TableCell>
            </TableRow>
          )
        })}
      </TableBody>
    </Table>
  )
}
