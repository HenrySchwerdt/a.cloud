import Box from '@mui/material/Box'
import { useT } from '@/i18n'

const COLUMN_WIDTH = 100
const ROW_HEIGHT = 21
const HEADER_HEIGHT = 24
const ROW_HEADER_WIDTH = 46
const COLUMNS = 26
const ROWS = 100

const letter = (index: number): string => String.fromCharCode(65 + index)

type Props = { zoom: number }

export function GridPreview({ zoom }: Props) {
  const t = useT()
  const column = COLUMN_WIDTH * zoom
  const row = ROW_HEIGHT * zoom
  return (
    <Box
      role="grid"
      aria-label={t('office.sheet.grid')}
      sx={{ flex: 1, minHeight: 0, overflow: 'auto', position: 'relative', bgcolor: 'background.paper', fontSize: 12 * zoom }}
    >
      <Box sx={{ position: 'sticky', top: 0, zIndex: 2, display: 'flex', height: HEADER_HEIGHT, width: ROW_HEADER_WIDTH + COLUMNS * column }}>
        <Box sx={{ position: 'sticky', left: 0, width: ROW_HEADER_WIDTH, flex: 'none', bgcolor: 'surfaceContainerLow', borderRight: '1px solid', borderBottom: '1px solid', borderColor: 'outlineVariant' }} />
        {Array.from({ length: COLUMNS }, (_, index) => (
          <Box
            key={letter(index)}
            sx={{ width: column, flex: 'none', display: 'grid', placeItems: 'center', color: index === 0 ? 'primary.main' : 'text.secondary', fontWeight: index === 0 ? 500 : 400, bgcolor: index === 0 ? 'primaryContainer.main' : 'surfaceContainerLow', borderRight: '1px solid', borderBottom: '1px solid', borderColor: 'outlineVariant' }}
          >
            {letter(index)}
          </Box>
        ))}
      </Box>
      <Box sx={{ display: 'flex', width: ROW_HEADER_WIDTH + COLUMNS * column, height: ROWS * row }}>
        <Box sx={{ position: 'sticky', left: 0, zIndex: 1, width: ROW_HEADER_WIDTH, flex: 'none' }}>
          {Array.from({ length: ROWS }, (_, index) => (
            <Box
              key={index}
              sx={{ height: row, display: 'grid', placeItems: 'center', color: index === 0 ? 'primary.main' : 'text.secondary', fontWeight: index === 0 ? 500 : 400, bgcolor: index === 0 ? 'primaryContainer.main' : 'surfaceContainerLow', borderRight: '1px solid', borderBottom: '1px solid', borderColor: 'outlineVariant', boxSizing: 'border-box' }}
            >
              {index + 1}
            </Box>
          ))}
        </Box>
        <Box
          sx={{
            position: 'relative',
            flex: 1,
            backgroundImage: 'linear-gradient(to right, var(--mui-palette-divider) 1px, transparent 1px), linear-gradient(to bottom, var(--mui-palette-divider) 1px, transparent 1px)',
            backgroundSize: `${column}px ${row}px`,
            backgroundPosition: '-1px -1px',
          }}
        >
          <Box sx={{ position: 'absolute', left: -1, top: -1, width: column + 1, height: row + 1, border: '2px solid', borderColor: 'primary.main', boxSizing: 'border-box', zIndex: 1 }}>
            <Box sx={{ position: 'absolute', right: -5, bottom: -5, width: 8, height: 8, borderRadius: '50%', bgcolor: 'primary.main', border: '1px solid', borderColor: 'background.paper' }} />
          </Box>
        </Box>
      </Box>
    </Box>
  )
}
