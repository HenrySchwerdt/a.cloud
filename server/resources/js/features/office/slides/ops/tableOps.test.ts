import { describe, expect, it } from 'vitest'
import { sample } from '../testModel'
import { slideOf } from '../model'
import { buildTable, columnIdsOf, deleteColumn, deleteRow, insertColumn, insertRow, isPlain, setCellText, type TableShape } from './tableOps'

function table(): TableShape {
  const model = sample()
  const slide = slideOf(model, 's1')
  if (!slide) throw new Error('slide')
  const shape = buildTable(model, slide, 3, 2, 'Table')
  if (shape.kind !== 'table') throw new Error('table')
  return shape
}

describe('table ops', () => {
  it('builds a header row and banded body rows with fresh ids', () => {
    const shape = table()
    expect(shape.rows).toHaveLength(3)
    expect(shape.columns).toHaveLength(2)
    expect(new Set([...shape.rows.map((row) => row.id), ...columnIdsOf(shape)]).size).toBe(5)
    expect(shape.rows[0]?.cells[0]?.fill).toEqual({ type: 'solid', color: '#D9E2F3' })
    expect(shape.geometry?.cy).toBe(shape.rows.reduce((sum, row) => sum + row.height, 0))
  })

  it('inserts and deletes rows and columns and keeps the frame in step', () => {
    const base = table()
    const wider = insertColumn(base, 0, true)
    expect(wider.columns).toHaveLength(3)
    expect(wider.rows.every((row) => row.cells.length === 3)).toBe(true)
    expect(wider.columnIds?.[0]).toBe(columnIdsOf(base)[0])
    expect(Math.abs(wider.columns.reduce((sum, width) => sum + width, 0) - base.columns.reduce((sum, width) => sum + width, 0))).toBeLessThan(3)
    expect(wider.geometry?.cx).toBe(wider.columns.reduce((sum, width) => sum + width, 0))
    const taller = insertRow(wider, 1, false)
    expect(taller.rows).toHaveLength(4)
    expect(taller.rows[1]?.id).not.toBe(base.rows[1]?.id)
    const back = deleteColumn(deleteRow(taller, 1), 1)
    expect(back.rows).toHaveLength(3)
    expect(back.columns).toHaveLength(2)
    expect(deleteRow(deleteRow(deleteRow(back, 0), 0), 0).rows).toHaveLength(1)
  })

  it('edits cell text and notices merged tables', () => {
    const shape = setCellText(table(), 1, 1, { paragraphs: [{ level: 0, runs: [{ kind: 'text', text: 'x' }] }] })
    expect(shape.rows[1]?.cells[1]?.text.paragraphs[0]?.runs[0]).toEqual({ kind: 'text', text: 'x' })
    expect(isPlain(shape)).toBe(true)
    const merged = { ...shape, rows: shape.rows.map((row, index) => (index === 0 ? { ...row, cells: row.cells.map((cell) => ({ ...cell, colspan: 2 })) } : row)) }
    expect(isPlain(merged)).toBe(false)
  })
})
