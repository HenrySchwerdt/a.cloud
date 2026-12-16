import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'

const W = 720
const H = 260
const PAD = { left: 44, right: 16, top: 12, bottom: 28 }

export type Series = { name: string; color: string; values: number[]; dashed?: boolean }

type ChartProps = { labels: string[]; series: Series[]; area?: boolean }

function ticks(max: number): number[] {
  const step = Math.max(1, Math.ceil(max / 4))
  return Array.from({ length: Math.ceil(max / step) + 1 }, (_unused, index) => index * step)
}

function Legend({ series }: { series: Series[] }) {
  return (
    <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', mb: 1 }}>
      {series.map((entry) => (
        <Box key={entry.name} sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
          <Box sx={{ width: 12, height: 12, borderRadius: '3px', bgcolor: entry.color }} />
          <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>{entry.name}</Typography>
        </Box>
      ))}
    </Box>
  )
}

function Frame({ max, labels, children }: { max: number; labels: string[]; children: React.ReactNode }) {
  const inner = { w: W - PAD.left - PAD.right, h: H - PAD.top - PAD.bottom }
  const every = Math.max(1, Math.ceil(labels.length / 8))
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" style={{ maxWidth: W }}>
      {ticks(max).map((tick) => {
        const y = PAD.top + inner.h - (tick / Math.max(max, 1)) * inner.h
        return (
          <g key={tick}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y} y2={y} stroke="var(--mui-palette-divider)" />
            <text x={PAD.left - 8} y={y + 4} textAnchor="end" fontSize="11" fill="var(--mui-palette-text-secondary)">{tick}</text>
          </g>
        )
      })}
      {labels.map((label, index) => (index % every === 0 ? <text key={`${label}${index}`} x={PAD.left + (labels.length <= 1 ? 0 : (index / (labels.length - 1)) * inner.w)} y={H - 8} textAnchor="middle" fontSize="11" fill="var(--mui-palette-text-secondary)">{label}</text> : null))}
      {children}
    </svg>
  )
}

export function LineChart({ labels, series, area }: ChartProps) {
  const max = Math.max(1, ...series.flatMap((entry) => entry.values))
  const inner = { w: W - PAD.left - PAD.right, h: H - PAD.top - PAD.bottom }
  const point = (index: number, value: number) => `${PAD.left + (labels.length <= 1 ? 0 : (index / (labels.length - 1)) * inner.w)},${PAD.top + inner.h - (value / max) * inner.h}`
  return (
    <Box>
      <Legend series={series} />
      <Frame max={max} labels={labels}>
        {series.map((entry) => {
          const line = entry.values.map((value, index) => point(index, value)).join(' ')
          const floor = `${PAD.left + inner.w},${PAD.top + inner.h} ${PAD.left},${PAD.top + inner.h}`
          return (
            <g key={entry.name}>
              {area ? <polygon points={`${line} ${floor}`} fill={entry.color} opacity="0.25" /> : null}
              <polyline points={line} fill="none" stroke={entry.color} strokeWidth="2" strokeDasharray={entry.dashed ? '6 4' : undefined} />
            </g>
          )
        })}
      </Frame>
    </Box>
  )
}

export function BarChart({ labels, series }: ChartProps) {
  const max = Math.max(1, ...series.flatMap((entry) => entry.values))
  const inner = { w: W - PAD.left - PAD.right, h: H - PAD.top - PAD.bottom }
  const group = inner.w / Math.max(labels.length, 1)
  const bar = Math.min(28, (group * 0.7) / Math.max(series.length, 1))
  return (
    <Box>
      <Legend series={series} />
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" style={{ maxWidth: W }}>
        {ticks(max).map((tick) => {
          const y = PAD.top + inner.h - (tick / max) * inner.h
          return (
            <g key={tick}>
              <line x1={PAD.left} x2={W - PAD.right} y1={y} y2={y} stroke="var(--mui-palette-divider)" />
              <text x={PAD.left - 8} y={y + 4} textAnchor="end" fontSize="11" fill="var(--mui-palette-text-secondary)">{tick}</text>
            </g>
          )
        })}
        {labels.map((label, index) => (
          <g key={`${label}${index}`}>
            {series.map((entry, order) => {
              const height = ((entry.values[index] ?? 0) / max) * inner.h
              return <rect key={entry.name} x={PAD.left + index * group + (group - bar * series.length) / 2 + order * bar} y={PAD.top + inner.h - height} width={bar - 2} height={height} rx="3" fill={entry.color} />
            })}
            <text x={PAD.left + index * group + group / 2} y={H - 8} textAnchor="middle" fontSize="11" fill="var(--mui-palette-text-secondary)">{label}</text>
          </g>
        ))}
      </svg>
    </Box>
  )
}
