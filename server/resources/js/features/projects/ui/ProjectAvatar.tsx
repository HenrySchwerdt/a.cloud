import Box from '@mui/material/Box'

export function ProjectAvatar({ name, color, size = 24 }: { name: string; color: string; size?: number }) {
  return (
    <Box aria-hidden="true" sx={{ width: size, height: size, borderRadius: size > 20 ? '6px' : '4px', bgcolor: color, color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: Math.round(size * 0.5), fontWeight: 600, flex: 'none' }}>
      {name.slice(0, 1).toUpperCase()}
    </Box>
  )
}
