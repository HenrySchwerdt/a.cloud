import type { Cell } from '@/types/api'
import { posKey, type Range } from './addr'
import { shiftFormula } from './formula'

const LISTS: readonly (readonly string[])[] = [
  ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'],
  ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'],
  ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
  ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
  ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'],
  ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'],
  ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
]
const TRAILING_NUMBER = /^(.*?)(\d+)$/

export type Direction = 'down' | 'up' | 'right' | 'left'

export function fillDirection(source: Range, target: Range): Direction | null {
  if (target.bottom > source.bottom) return 'down'
  if (target.top < source.top) return 'up'
  if (target.right > source.right) return 'right'
  if (target.left < source.left) return 'left'
  return null
}

function wrapAround(list: readonly string[], index: number): string {
  return list[((index % list.length) + list.length) % list.length] ?? ''
}

function listOf(text: string): { list: readonly string[]; index: number } | null {
  for (const list of LISTS) {
    const index = list.findIndex((item) => item.toLowerCase() === text.toLowerCase())
    if (index >= 0) return { list, index }
  }
  return null
}

function arithmetic(values: readonly number[]): number | null {
  if (values.length < 2) return null
  const step = (values[1] ?? 0) - (values[0] ?? 0)
  for (let i = 2; i < values.length; i++) if (Math.abs((values[i] ?? 0) - (values[i - 1] ?? 0) - step) > 1e-9) return null
  return step
}

function seriesValue(source: readonly (Cell | undefined)[], offset: number): Cell['v'] | undefined {
  const values = source.map((cell) => cell?.v)
  if (values.every((value): value is number => typeof value === 'number')) {
    const step = arithmetic(values)
    if (step === null) return undefined
    return offset >= 0 ? (values[values.length - 1] ?? 0) + step * (offset + 1) : (values[0] ?? 0) + step * offset
  }
  const texts = values.filter((value): value is string => typeof value === 'string')
  if (texts.length !== values.length) return undefined
  const named = texts.map(listOf)
  const first = named[0]
  if (first && named.every((item) => item?.list === first.list)) {
    const steps = named.map((item) => item?.index ?? 0)
    const step = steps.length > 1 ? (steps[1] ?? 0) - (steps[0] ?? 0) : 1
    const anchor = offset >= 0 ? (steps[steps.length - 1] ?? 0) + step * (offset + 1) : (steps[0] ?? 0) + step * offset
    return wrapAround(first.list, anchor)
  }
  const matches = texts.map((text) => TRAILING_NUMBER.exec(text))
  const head = matches[0]
  if (head && matches.every((match) => match && match[1] === head[1])) {
    const numbers = matches.map((match) => Number(match?.[2]))
    const step = numbers.length > 1 ? arithmetic(numbers) : 1
    if (step === null) return undefined
    const next = offset >= 0 ? (numbers[numbers.length - 1] ?? 0) + step * (offset + 1) : (numbers[0] ?? 0) + step * offset
    const digits = (head[2] ?? '').length
    return `${head[1]}${String(Math.max(0, next)).padStart(head[2]?.startsWith('0') ? digits : 0, '0')}`
  }
  return undefined
}

export type Line = { source: readonly (Cell | undefined)[]; place: (index: number) => number }

function fillLine(line: Line, count: number, backward: boolean, rowStep: number, colStep: number, copyOnly: boolean, out: Map<number, Cell | null>) {
  const n = line.source.length
  const formulaFree = line.source.every((cell) => cell?.f === undefined)
  for (let k = 1; k <= count; k++) {
    const offset = backward ? -k : k - 1
    const base = backward ? n - (k % n || n) : (k - 1) % n
    const origin = line.source[base]
    const series = formulaFree && !copyOnly ? seriesValue(line.source, offset) : undefined
    const key = line.place(backward ? -k : n - 1 + k)
    if (!origin) {
      out.set(key, null)
      continue
    }
    if (origin.f !== undefined) {
      const delta = (backward ? -k : n - 1 + k) - base
      const { v: _v, e: _e, ...rest } = origin
      out.set(key, { ...rest, f: shiftFormula(origin.f, rowStep * delta, colStep * delta) })
    } else if (series !== undefined) out.set(key, { ...origin, v: series })
    else out.set(key, { ...origin })
  }
}

export function fillCells(cellAt: (row: number, col: number) => Cell | undefined, source: Range, target: Range, copyOnly = false): Map<number, Cell | null> {
  const direction = fillDirection(source, target)
  const out = new Map<number, Cell | null>()
  if (!direction) return out
  const vertical = direction === 'down' || direction === 'up'
  const backward = direction === 'up' || direction === 'left'
  const n = vertical ? source.bottom - source.top + 1 : source.right - source.left + 1
  const count = vertical ? (backward ? source.top - target.top : target.bottom - source.bottom) : backward ? source.left - target.left : target.right - source.right
  const lines = vertical ? source.right - source.left + 1 : source.bottom - source.top + 1
  for (let l = 0; l < lines; l++) {
    const src: (Cell | undefined)[] = []
    for (let i = 0; i < n; i++) src.push(vertical ? cellAt(source.top + i, source.left + l) : cellAt(source.top + l, source.left + i))
    const place = (index: number) => (vertical ? posKey(source.top + index, source.left + l) : posKey(source.top + l, source.left + index))
    fillLine({ source: src, place }, count, backward, vertical ? 1 : 0, vertical ? 0 : 1, copyOnly, out)
  }
  return out
}
