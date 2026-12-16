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
      height: 56,
      px: 2,
      borderRadius: '12px',
      textAlign: 'left',
      bgcolor: outlined ? 'transparent' : 'surfaceContainer',
      border: outlined ? '1px solid' : 0,
      borderColor: 'outlineVariant',
      '&:hover': { bgcolor: 'action.hover' },
    }}>
      {children}
    </ButtonBase>
  )
}
