import MuiSnackbar from '@mui/material/Snackbar'
import Slide from '@mui/material/Slide'
import { Button } from './Button'
import { dismissSnackbar, useSnackbar } from './hooks/snackbar'

export function SnackbarHost() {
  const item = useSnackbar()
  return (
    <MuiSnackbar
      key={item?.id}
      open={item !== null}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
      slots={{ transition: Slide }}
      message={item?.message}
      onClose={(_event, reason) => (reason === 'clickaway' ? undefined : dismissSnackbar(item?.id))}
      slotProps={{ content: { role: 'status', sx: item?.tone === 'error' ? { backgroundColor: 'error.main', color: 'error.contrastText' } : undefined } }}
      action={
        item?.action ? (
          <Button
            variant="text"
            onClick={() => {
              const run = item.action?.run
              dismissSnackbar(item.id)
              run?.()
            }}
            style={{ color: 'var(--mui-palette-inverse-primary)' }}
          >
            {item.action.label}
          </Button>
        ) : undefined
      }
    />
  )
}
