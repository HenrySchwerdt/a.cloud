import type { ReactNode } from 'react'
import type { PresentationModel, Shape, SlideLayout } from '@/types/api'
import { cn } from '@/ui/shadcn/utils'
import { boxOf, frameOf, rotationOf } from '../geometry'
import { ShapeText } from './ShapeText'
import { fillColor, fillStyle, hexOf, lineStyle, shadowFilter } from './style'
import { LineShape } from './LineShape'

type Props = { shape: Shape; layout: SlideLayout | undefined; theme: PresentationModel['theme']; unit: number; mediaUrl: (part: string) => string; textColor: string; hideText?: boolean; cells?: CellHooks }

export type CellHooks = { active: { shapeId: string; row: number; col: number } | null; slot: (shapeId: string, row: number, col: number) => ReactNode }

export function imageUrl(src: string, mediaUrl: (part: string) => string): string {
  return src.startsWith('media:') ? mediaUrl(src.slice(6)) : src
}

function Body({ shape, layout, theme, unit, mediaUrl, textColor, hideText, cells }: Props) {
  const pt = unit * 12700
  if (shape.kind === 'text') {
    const curved = shape.preset === 'ellipse' || shape.preset === 'roundRect'
    return (
      <div className="relative size-full" style={curved ? undefined : { ...fillStyle(shape.fill, theme, (src) => imageUrl(src, mediaUrl)), ...lineStyle(shape.line, pt) }}>
        {curved ? <Outline shape={shape} theme={theme} pt={pt} /> : null}
        {hideText ? null : <ShapeText body={shape.text} placeholder={shape.placeholder} layout={layout} scale={pt} theme={theme} color={textColor} />}
      </div>
    )
  }
  if (shape.kind === 'image') return <img src={imageUrl(shape.src, mediaUrl)} alt={shape.alt ?? shape.name} className="size-full object-fill" draggable={false} style={lineStyle(shape.line, pt)} />
  if (shape.kind === 'table') return <TableBody shape={shape} unit={unit} theme={theme} mediaUrl={mediaUrl} cells={cells} />
  if (shape.kind === 'opaque') return <div className="flex size-full items-center justify-center border border-dashed border-border text-xs text-muted-foreground">{shape.text ?? shape.label}</div>
  return null
}

function Outline({ shape, theme, pt }: { shape: Extract<Shape, { kind: 'text' }>; theme: PresentationModel['theme']; pt: number }) {
  const fill = fillColor(shape.fill, theme) ?? 'none'
  const stroke = shape.line?.color ? hexOf(shape.line.color) : 'none'
  const width = (shape.line?.width ?? 1) * pt
  return (
    <svg className="absolute inset-0 size-full overflow-visible" preserveAspectRatio="none" aria-hidden="true">
      {shape.preset === 'ellipse' ? <ellipse cx="50%" cy="50%" rx="50%" ry="50%" fill={fill} stroke={stroke} strokeWidth={width} /> : <rect width="100%" height="100%" rx="12%" fill={fill} stroke={stroke} strokeWidth={width} />}
    </svg>
  )
}

function TableBody({ shape, unit, theme, mediaUrl, cells }: { shape: Extract<Shape, { kind: 'table' }>; unit: number; theme: PresentationModel['theme']; mediaUrl: (part: string) => string; cells: CellHooks | undefined }) {
  const pt = unit * 12700
  return (
    <table className="size-full border-collapse" style={{ tableLayout: 'fixed' }}>
      <tbody>
        {shape.rows.map((row, rowIndex) => (
          <tr key={row.id} style={{ height: row.height * unit }}>
            {row.cells.map((cell, index) => cell.merged ? null : (
              <td key={index} data-cell={`${rowIndex}:${index}`} colSpan={cell.colspan} rowSpan={cell.rowspan} className={cn('border border-border p-0 align-top', cells?.active?.shapeId === shape.id && cells.active.row === rowIndex && cells.active.col === index && 'outline-2 -outline-offset-2 outline-primary')} style={fillStyle(cell.fill, theme, (src) => imageUrl(src, mediaUrl))}>
                {cells?.slot(shape.id, rowIndex, index) ?? <ShapeText body={cell.text} placeholder={null} scale={pt} theme={theme} color={hexOf(theme.colors.dk1 ?? '#000000')} />}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export function ShapeView(props: Props) {
  const { shape, layout, unit } = props
  const box = boxOf(shape, layout)
  if (!box) return null
  const frame = frameOf(box, unit)
  const rotation = rotationOf(shape)
  const style = { position: 'absolute' as const, ...frame, transform: rotation ? `rotate(${rotation}deg)` : undefined, filter: shape.kind === 'text' ? shadowFilter(shape.shadow, unit * 12700) : undefined }
  if (shape.kind === 'line') return <LineShape shape={shape} frame={frame} unit={unit} />
  return (
    <div data-shape={shape.id} style={style}>
      <Body {...props} />
    </div>
  )
}
