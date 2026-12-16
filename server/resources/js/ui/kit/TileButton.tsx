import type { ReactNode } from 'react'
import ButtonBase from '@mui/material/ButtonBase'

export function TileButton({ children, onClick, outlined = false }: { children: ReactNode; onClick: () => void; outlined?: boolean }) {
  return (
    <ButtonBase onClick={onClick} sx={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'flex-start',
      gap: 1.5,
      minWidth: 0,
      height: 48,
      px: 2,
      borderRadius: 2,
      textAlign: 'left',
      bgcolor: 'background.paper',
      border: '1px solid',
      borderColor: outlined ? 'outlineVariant' : 'divider',
      '&:hover': { bgcolor: 'action.hover' },
    }}>
      {children}
    </ButtonBase>
  )
}
