import type { Shape } from '@/types/api'
import { hexOf } from './style'

type Props = { shape: Extract<Shape, { kind: 'line' }>; frame: { left: number; top: number; width: number; height: number }; unit: number }

const HEADS = new Set(['triangle', 'arrow', 'stealth', 'open'])

export function LineShape({ shape, frame, unit }: Props) {
  const pad = 12
  const width = Math.max(1, (shape.line?.width ?? 1) * unit * 12700)
  const color = hexOf(shape.line?.color ?? '#000000')
  const at = (point: { x: number; y: number }) => ({ x: point.x * unit - frame.left + pad, y: point.y * unit - frame.top + pad })
  const [a, b] = [at(shape.start), at(shape.end)]
  const id = `arrow-${shape.id}`
  const head = shape.tail && HEADS.has(shape.tail) ? `url(#${id})` : undefined
  const tail = shape.head && HEADS.has(shape.head) ? `url(#${id})` : undefined
  return (
    <svg data-shape={shape.id} className="absolute overflow-visible" style={{ left: frame.left - pad, top: frame.top - pad }} width={frame.width + pad * 2} height={frame.height + pad * 2}>
      <defs>
        <marker id={id} markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto-start-reverse" markerUnits="strokeWidth">
          <path d="M0,0 L6,3 L0,6 z" fill={color} />
        </marker>
      </defs>
      <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={color} strokeWidth={width} strokeDasharray={shape.line?.dash && shape.line.dash !== 'solid' ? `${width * 3} ${width * 2}` : undefined} markerEnd={head} markerStart={tail} />
    </svg>
  )
}
