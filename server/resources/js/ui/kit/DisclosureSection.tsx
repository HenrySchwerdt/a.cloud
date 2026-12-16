import { useState, type ReactNode } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { ToolbarButton } from './ToolbarButton'
import { ChevronDownIcon, ChevronRightIcon } from 'lucide-react'

export function DisclosureSection({ title, children, actions }: { title: string; children: ReactNode; actions?: ReactNode }) {
  const [expanded, setExpanded] = useState(true)
  return (
    <Box component="section" sx={{ mb: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, mb: 1.5 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
          <ToolbarButton label={title} icon={expanded ? ChevronDownIcon : ChevronRightIcon} aria-expanded={expanded} onClick={() => setExpanded(!expanded)} />
          <Typography component="h2" variant="h6">{title}</Typography>
        </Box>
        {expanded ? actions : null}
      </Box>
      {expanded ? children : null}
    </Box>
  )
}
