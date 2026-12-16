import Box from '@mui/material/Box'
import { sampleMarker, type ListPreset } from './presets'

export function ListSample({ preset }: { preset: ListPreset }) {
  return (
    <Box aria-hidden sx={{ display: 'grid', gap: '3px', width: 56, fontSize: 9, lineHeight: '11px', color: 'text.primary' }}>
      {[0, 1, 2].map((index) => (
        <Box key={index} sx={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          <Box component="span" sx={{ width: 14, textAlign: 'right', fontSize: 9, flex: 'none' }}>
            {sampleMarker(preset, index)}
          </Box>
          <Box component="span" sx={{ height: 3, flex: 1, borderRadius: 2, bgcolor: 'outlineVariant' }} />
        </Box>
      ))}
    </Box>
  )
}
