import Box from '@mui/material/Box'

export function ProjectAvatar({ name, color, size = 24 }: { name: string; color: string; size?: number }) {
  return (
    <Box aria-hidden="true" sx={{ width: size, height: size, borderRadius: '6px', bgcolor: color, color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: Math.round(size * 0.5), fontWeight: 500, flex: 'none' }}>
      {name.slice(0, 1).toUpperCase()}
    </Box>
  )
}
