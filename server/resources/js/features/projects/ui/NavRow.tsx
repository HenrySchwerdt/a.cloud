import type { ReactNode } from 'react'
import Box from '@mui/material/Box'
import ListItemButton from '@mui/material/ListItemButton'
import Typography from '@mui/material/Typography'

type Props = { icon: ReactNode; label: string; href: string; active: boolean; count?: number | null; trailing?: ReactNode }

export function NavRow({ icon, label, href, active, count, trailing }: Props) {
  return (
    <Box sx={{ position: 'relative', '&:hover .nav-trailing, &:focus-within .nav-trailing': { opacity: 1 } }}>
      <ListItemButton href={href} selected={active} aria-current={active ? 'page' : undefined} sx={{ pr: trailing ? 5 : 1 }}>
        <Box sx={{ display: 'flex', color: active ? 'text.primary' : 'text.secondary' }}>{icon}</Box>
        <Typography noWrap variant="subtitle2" sx={{ flex: 1, fontWeight: active ? 500 : 400, color: 'inherit' }}>{label}</Typography>
        {count ? <Typography variant="caption" sx={{ color: 'text.secondary' }}>{count}</Typography> : null}
      </ListItemButton>
      {trailing ? <Box className="nav-trailing" sx={{ position: 'absolute', right: 2, top: '50%', transform: 'translateY(-50%)', opacity: { xs: 1, md: 0 }, '&:focus-within': { opacity: 1 } }}>{trailing}</Box> : null}
    </Box>
  )
}
