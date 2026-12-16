import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import Typography from '@mui/material/Typography'
import { useEnv } from '../state/env'
import type { CalendarMessageKey } from '../messages'

const ROWS: ReadonlyArray<readonly [string, CalendarMessageKey]> = [
  ['n  /  c', 'cal.shortcut.create'],
  ['t', 'cal.shortcut.today'],
  ['d  4  w  5  m  a', 'cal.shortcut.views'],
  ['j  /  k', 'cal.shortcut.period'],
  ['Ctrl+Z  /  Ctrl+Shift+Z', 'cal.shortcut.undo'],
  ['Tab, ↑ ↓ ← →', 'cal.shortcut.open'],
  ['Enter', 'cal.shortcut.open'],
  ['Shift + ← → ↑ ↓', 'cal.shortcut.move'],
  ['Alt + Shift + ↑ ↓', 'cal.shortcut.resize'],
  ['Delete', 'cal.shortcut.delete'],
  ['Esc', 'cal.shortcut.escape'],
  ['?', 'cal.shortcut.help'],
]

export function ShortcutsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useEnv()
  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth aria-labelledby="shortcuts-title">
      <DialogTitle id="shortcuts-title">{t('cal.shortcuts')}</DialogTitle>
      <DialogContent>
        <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(150px, auto) 1fr', gap: 1.25, columnGap: 3 }}>
          {ROWS.map(([keys, label], index) => (
            <Box key={`${keys}${index}`} sx={{ display: 'contents' }}>
              <Typography component="kbd" sx={{ fontFamily: 'inherit', fontSize: 13, fontWeight: 500, whiteSpace: 'nowrap' }}>
                {keys}
              </Typography>
              <Typography variant="body1">{t(label)}</Typography>
            </Box>
          ))}
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{t('cal.close')}</Button>
      </DialogActions>
    </Dialog>
  )
}
