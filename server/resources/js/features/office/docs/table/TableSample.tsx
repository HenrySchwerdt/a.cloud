import { backgroundFor, type TableTemplate } from './templates'

type Props = { template: TableTemplate; rows?: number; cols?: number; width?: number }

export function TableSample({ template, rows = 4, cols = 4, width = 56 }: Props) {
  const cell = width / cols
  const height = (width * 0.7 * rows) / 4
  const row = height / rows
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden>
      {Array.from({ length: rows }, (_, r) =>
        Array.from({ length: cols }, (_, c) => (
          <rect key={`${r}-${c}`} x={c * cell + 0.5} y={r * row + 0.5} width={cell - 1} height={row - 1} fill={backgroundFor(template, r) ?? undefined} strokeWidth="1" className={backgroundFor(template, r) ? 'stroke-input' : 'fill-white stroke-input'} />
        )),
      )}
    </svg>
  )
}
