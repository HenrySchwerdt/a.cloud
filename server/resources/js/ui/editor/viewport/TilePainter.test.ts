import { appendFileSync } from 'node:fs'
import { beforeAll, describe, expect, test } from 'vitest'
import type { EngineSession } from '../engine/session'
import type { Raster } from '../engine/types'
import { openCorpus, wasmBuilt } from '../testing/realEngine'
import { PX_PER_PT, STRIP_POINTS } from './layout'
import { TilePainter, type Surface } from './TilePainter'

class Recorder implements Surface {
  paints: Raster[] = []
  paint(raster: Raster): void {
    this.paints.push(raster)
  }
}

const never = () => () => undefined

function inked(raster: Raster): number {
  let count = 0
  for (let at = 0; at < raster.rgba.length; at += 4) if ((raster.rgba[at] ?? 255) < 128) count += 1
  return count
}

describe.skipIf(!wasmBuilt)('painting page strips of the real engine', () => {
  let session: EngineSession
  beforeAll(async () => {
    session = await openCorpus()
  })

  test('a strip is painted once and not again until the document changes', () => {
    const painter = new TilePainter(session, never)
    const surface = new Recorder()
    painter.attach('0:0', { page: 0, y: 0, w: 595, h: STRIP_POINTS, scale: PX_PER_PT }, surface)
    painter.flush()
    expect(surface.paints.length).toBe(1)
    const first = surface.paints[0]
    expect(first?.width).toBeGreaterThanOrEqual(Math.round(595 * PX_PER_PT))
    expect(first ? inked(first) : 0).toBeGreaterThan(100)
    painter.flush()
    expect(surface.paints.length).toBe(1)
    session.run('text.insert', { text: 'changed' })
    painter.invalidate(null)
    painter.flush()
    expect(surface.paints.length).toBe(2)
  })

  test('selection changes do not repaint, content changes repaint the strip with the caret first', () => {
    const painter = new TilePainter(session, never, () => 0)
    const near = new Recorder()
    const far = new Recorder()
    const order: string[] = []
    painter.attach('far', { page: 0, y: 576, w: 595, h: STRIP_POINTS, scale: 1 }, { paint: (raster) => { order.push('far'); far.paint(raster) } })
    painter.attach('near', { page: 0, y: 0, w: 595, h: STRIP_POINTS, scale: 1 }, { paint: (raster) => { order.push('near'); near.paint(raster) } })
    painter.flush()
    order.length = 0
    session.run('caret.docStart', {})
    painter.invalidate(session.view().caret)
    painter.flush()
    expect(order).toEqual([])
    session.run('text.insert', { text: 'x' })
    painter.invalidate(session.view().caret)
    painter.flush()
    expect(order).toEqual(['near', 'far'])
  })

  test('a change on a late page repaints only that page and the ones after it, the earlier pages keep their pixels', async () => {
    const long = await openCorpus()
    const paragraph = 'Lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor. '.repeat(12)
    for (let step = 0; step < 14; step += 1) long.run('text.insert', { text: `${paragraph}\n${paragraph}\n${paragraph}\n${paragraph}\n${paragraph}\n${paragraph}\n${paragraph}\n${paragraph}`, paragraphs: true })
    const last = long.view().caret?.page ?? 0
    expect(last).toBeGreaterThan(3)
    const painter = new TilePainter(long, never, () => 0)
    const first = new Recorder()
    const late = new Recorder()
    painter.attach('first', { page: 0, y: 0, w: 595, h: STRIP_POINTS, scale: 1 }, first)
    painter.attach('late', { page: last, y: 0, w: 595, h: STRIP_POINTS, scale: 1 }, late)
    painter.invalidate(null)
    painter.flush()
    expect([first.paints.length, late.paints.length]).toEqual([1, 1])
    long.run('text.insert', { text: 'q' })
    expect(long.view().caret?.page).toBe(last)
    painter.invalidate(long.view().caret)
    painter.flush()
    expect(first.paints.length).toBe(1)
    expect(late.paints.length).toBe(2)
    long.run('caret.docStart', {})
    long.run('text.insert', { text: 'q' })
    painter.invalidate(long.view().caret)
    painter.flush()
    expect([first.paints.length, late.paints.length]).toEqual([2, 3])
  })

  test('typing latency on a long document: command, relayout and the repaint of the strips in view', async () => {
    const long = await openCorpus()
    const paragraph = 'Lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. '.repeat(8)
    for (let page = 0; page < 40; page += 1) {
      long.run('text.insert', { text: `${paragraph}\n${paragraph}\n${paragraph}\n${paragraph}\n${paragraph}\n${paragraph}\n${paragraph}\n${paragraph}`, paragraphs: true })
    }
    const pages = long.view().pages.length
    expect(pages).toBeGreaterThan(8)
    long.run('caret.docStart', {})
    for (let step = 0; step < 4; step += 1) long.run('caret.pageDown', {})
    const painter = new TilePainter(long, never)
    const surfaces = [0, 1, 2, 3, 4].map(() => new Recorder())
    surfaces.forEach((surface, index) => painter.attach(`s${index}`, { page: long.view().caret?.page ?? 0, y: index * STRIP_POINTS, w: 595, h: STRIP_POINTS, scale: PX_PER_PT * 2 }, surface))
    painter.invalidate(long.view().caret)
    painter.flush()
    const samples: number[] = []
    const caretOnly: number[] = []
    for (let key = 0; key < 20; key += 1) {
      const started = performance.now()
      long.run('text.insert', { text: 'a' })
      long.view()
      painter.invalidate(long.view().caret)
      painter.flush()
      samples.push(performance.now() - started)
      const t = performance.now()
      long.run('text.insert', { text: 'b' })
      long.view()
      caretOnly.push(performance.now() - t)
    }
    samples.sort((a, b) => a - b)
    caretOnly.sort((a, b) => a - b)
    const median = samples[Math.floor(samples.length / 2)] ?? 0
    appendFileSync('/tmp/claude-0/s/296055532408/scratchpad/latency.txt', `pages=${pages} key+view+5 strips@2x median=${median.toFixed(1)}ms max=${samples.at(-1)?.toFixed(1)}ms; key+view only median=${(caretOnly[10] ?? 0).toFixed(1)}ms\n`)
    expect(median).toBeLessThan(1000)
  })
})
