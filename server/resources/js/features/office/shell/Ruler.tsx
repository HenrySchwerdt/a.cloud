import type { ReactNode } from 'react'
import Box from '@mui/material/Box'
import { useT } from '@/i18n'
import { CM_PX, rulerTicks, tickPath } from './rulerGeometry'

export const RULER_THICKNESS = 18

type Props = {
  orientation: 'horizontal' | 'vertical'
  extent: number
  zero: number
  zoom: number
  marginStart?: number
  marginEnd?: number
  label?: string
  children?: ReactNode
}

export function Ruler({ orientation, extent, zero, zoom, marginStart = 0, marginEnd = extent, label, children }: Props) {
  const t = useT()
  const horizontal = orientation === 'horizontal'
  const ticks = rulerTicks(0, extent, zero, CM_PX * zoom)
  const width = horizontal ? extent : RULER_THICKNESS
  const height = horizontal ? RULER_THICKNESS : extent
  const area = (from: number, size: number) => (horizontal ? { x: from, y: 0, width: size, height } : { x: 0, y: from, width, height: size })
  return (
    <Box
      role="img"
      aria-label={label ?? t('office.docs.ruler')}
      sx={{ position: 'relative', width, height, flex: 'none', color: 'text.secondary', bgcolor: 'background.paper', userSelect: 'none' }}
    >
      <svg width={width} height={height} style={{ position: 'absolute', inset: 0 }}>
        <rect {...area(0, marginStart)} fill="var(--mui-palette-surfaceContainerHigh)" />
        <rect {...area(marginEnd, extent - marginEnd)} fill="var(--mui-palette-surfaceContainerHigh)" />
        <path d={tickPath(ticks, RULER_THICKNESS)} stroke="currentColor" strokeWidth="1" fill="none" transform={horizontal ? undefined : 'matrix(0 1 1 0 0 0)'} />
        {ticks
          .filter((tick) => tick.label !== null && tick.label > 0)
          .map((tick) => (
            <text
              key={tick.offset}
              x={horizontal ? tick.offset : RULER_THICKNESS / 2}
              y={horizontal ? RULER_THICKNESS / 2 + 3.5 : tick.offset}
              textAnchor="middle"
              dominantBaseline={horizontal ? undefined : 'central'}
              transform={horizontal ? undefined : `rotate(-90 ${RULER_THICKNESS / 2} ${tick.offset})`}
              fontSize="10"
              fill="currentColor"
              fontFamily="inherit"
            >
              {tick.label}
            </text>
          ))}
      </svg>
      {children}
    </Box>
  )
}
