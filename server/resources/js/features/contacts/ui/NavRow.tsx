import type { ReactNode } from 'react'
import Box from '@mui/material/Box'
import ListItemButton from '@mui/material/ListItemButton'
import Typography from '@mui/material/Typography'

type Props = { icon: ReactNode; label: string; count?: number | null; active: boolean; onClick: () => void; href: string; trailing?: ReactNode }

export function NavRow({ icon, label, count, active, onClick, href, trailing }: Props) {
  return (
    <Box sx={{ position: 'relative', '&:hover .nav-trailing, &:focus-within .nav-trailing': { opacity: 1 } }}>
      <ListItemButton
        href={href}
        selected={active}
        aria-current={active ? 'page' : undefined}
        onClick={(event) => {
          event.preventDefault()
          onClick()
        }}
        sx={{
          gap: 1.5,
          pr: trailing ? 6 : 2,
          '&.Mui-selected, &.Mui-selected:hover': { bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText' },
        }}
      >
        <Box sx={{ display: 'flex', color: 'inherit' }}>{icon}</Box>
        <Typography noWrap variant="subtitle2" sx={{ flex: 1, fontWeight: active ? 500 : 400, color: 'inherit' }}>{label}</Typography>
        {count === undefined || count === null ? null : <Typography variant="body2" sx={{ color: 'inherit', opacity: 0.8 }}>{count}</Typography>}
      </ListItemButton>
      {trailing ? <Box className="nav-trailing" sx={{ position: 'absolute', right: 4, top: '50%', transform: 'translateY(-50%)', opacity: { xs: 1, md: 0 }, '&:focus-within': { opacity: 1 } }}>{trailing}</Box> : null}
    </Box>
  )
}
