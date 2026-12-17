import type { Fill, Shape, Slide, TableCell, TableRow, TextBody } from '@/types/api'
import { replaceShape, replaceSlide, type SlidesModel } from '../model'
import { freshSlideId, nextShapeId } from './ids'
import { emptyBody } from './textBody'

export type TableShape = Extract<Shape, { kind: 'table' }>

const EMU_PER_INCH = 914400
const ROW_EMU = 370840
const HEADER = '#D9E2F3'
const BAND = ['#FFFFFF', '#F3F5FA']
const MIN_COLUMN = 182880

export function isTable(shape: Shape | undefined): shape is TableShape {
  return shape?.kind === 'table'
}

export function columnIdsOf(shape: TableShape): string[] {
  return shape.columnIds?.length === shape.columns.length ? [...shape.columnIds] : shape.columns.map((_, index) => `${shape.id}.c${index}`)
}

export function isPlain(shape: TableShape): boolean {
  return shape.rows.every((row) => row.cells.every((cell) => cell.colspan <= 1 && cell.rowspan <= 1 && !cell.merged))
}

function solid(color: string): Fill {
  return { type: 'solid', color }
}

function cellOf(fill: Fill | null, text: TextBody = emptyBody()): TableCell {
  return { text, colspan: 1, rowspan: 1, merged: false, fill }
}

function headerBody(): TextBody {
  return { paragraphs: [{ level: 0, runs: [] }] }
}

export function buildTable(model: SlidesModel, slide: Slide, rows: number, columns: number, label: string): Shape {
  const id = nextShapeId(slide)
  const cx = Math.round(model.size.cx * 0.7)
  const width = Math.round(cx / columns)
  const built: TableRow[] = Array.from({ length: rows }, (_, row) => ({
    id: freshSlideId(),
    height: ROW_EMU,
    cells: Array.from({ length: columns }, () => cellOf(row === 0 ? solid(HEADER) : solid(BAND[(row - 1) % 2] ?? '#FFFFFF'), row === 0 ? headerBody() : emptyBody())),
  }))
  const cy = ROW_EMU * rows
  return {
    kind: 'table',
    id,
    name: `${label} ${id.slice(2)}`,
    geometry: { x: Math.round((model.size.cx - width * columns) / 2), y: Math.round(Math.max(EMU_PER_INCH, (model.size.cy - cy) / 2)), cx: width * columns, cy },
    columns: Array.from({ length: columns }, () => width),
    columnIds: Array.from({ length: columns }, () => freshSlideId()),
    rows: built,
  }
}

function resized(shape: TableShape, columns: number[], rows: TableRow[]): TableShape {
  const geometry = shape.geometry ? { ...shape.geometry, cx: columns.reduce((sum, value) => sum + value, 0), cy: rows.reduce((sum, row) => sum + row.height, 0) } : shape.geometry
  return { ...shape, geometry, columns, rows }
}

export function insertRow(shape: TableShape, at: number, after: boolean): TableShape {
  const reference = shape.rows[at]
  if (!reference) return shape
  const source = at === 0 && after && shape.rows[1] ? shape.rows[1] : reference
  const added: TableRow = { id: freshSlideId(), height: source.height, cells: source.cells.map((cell) => cellOf(cell.fill)) }
  const rows = [...shape.rows]
  rows.splice(after ? at + 1 : at, 0, added)
  return resized(shape, shape.columns, rows)
}

export function insertColumn(shape: TableShape, at: number, after: boolean): TableShape {
  const width = shape.columns[at]
  if (width === undefined) return shape
  const position = after ? at + 1 : at
  const total = shape.columns.reduce((sum, value) => sum + value, 0)
  const widened = [...shape.columns]
  widened.splice(position, 0, width)
  const factor = total / widened.reduce((sum, value) => sum + value, 0)
  const columns = widened.map((value) => Math.max(MIN_COLUMN, Math.round(value * factor)))
  const ids = columnIdsOf(shape)
  ids.splice(position, 0, freshSlideId())
  const rows = shape.rows.map((row) => {
    const cells = [...row.cells]
    cells.splice(position, 0, cellOf(row.cells[at]?.fill ?? null))
    return { ...row, cells }
  })
  return { ...resized(shape, columns, rows), columnIds: ids }
}

export function deleteRow(shape: TableShape, at: number): TableShape {
  if (shape.rows.length <= 1) return shape
  return resized(shape, shape.columns, shape.rows.filter((_, index) => index !== at))
}

export function deleteColumn(shape: TableShape, at: number): TableShape {
  if (shape.columns.length <= 1) return shape
  const columns = shape.columns.filter((_, index) => index !== at)
  const ids = columnIdsOf(shape).filter((_, index) => index !== at)
  const rows = shape.rows.map((row) => ({ ...row, cells: row.cells.filter((_, index) => index !== at) }))
  return { ...resized(shape, columns, rows), columnIds: ids }
}

export function setCellText(shape: TableShape, row: number, column: number, text: TextBody): TableShape {
  return { ...shape, rows: shape.rows.map((item, index) => (index === row ? { ...item, cells: item.cells.map((cell, at) => (at === column ? { ...cell, text } : cell)) } : item)) }
}

export function setCellFill(shape: TableShape, row: number, column: number, color: string | null): TableShape {
  const fill: Fill = color === null ? { type: 'none' } : solid(color)
  return { ...shape, rows: shape.rows.map((item, index) => (index === row ? { ...item, cells: item.cells.map((cell, at) => (at === column ? { ...cell, fill } : cell)) } : item)) }
}

export function updateTable(model: SlidesModel, slideId: string, id: string, change: (shape: TableShape) => TableShape): SlidesModel {
  return replaceShape(model, slideId, id, (shape) => (isTable(shape) ? change(shape) : shape))
}

export function addToSlide(model: SlidesModel, slideId: string, shape: Shape): SlidesModel {
  return replaceSlide(model, slideId, (slide) => ({ ...slide, shapes: [...slide.shapes, shape] }))
}

export function minColumn(): number {
  return MIN_COLUMN
}
