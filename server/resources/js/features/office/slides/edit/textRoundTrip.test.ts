import { describe, expect, it } from 'vitest'
import type { TextBody } from '@/types/api'
import type { ParsedParagraph } from '@/ui/hooks/textBox/types'
import { sample } from '../testModel'
import { geometryOf } from '../geometry'
import { defaultsFor, normalizeLink, safeLink } from '../render/style'
import { nextIndex } from '../ui/PresentMode'
import { describe as describeBody } from './describe'
import { fromParsed } from './fromParsed'

const body: TextBody = {
  paragraphs: [
    { level: 0, align: 'center', bullet: { kind: 'char', char: '•' }, runs: [{ kind: 'text', text: 'Bold', bold: true, size: 20, color: '#C00000' }, { kind: 'text', text: ' plain' }] },
    { level: 1, runs: [] },
  ],
}

describe('text editing bridge', () => {
  it('describes a body for the editable box with sizes in pixels', () => {
    const model = sample()
    const paragraphs = describeBody(body, null, 2, model.theme)
    expect(paragraphs[0]?.align).toBe('center')
    expect(paragraphs[0]?.marker).toBe('•')
    expect(paragraphs[1]?.indentPx).toBe(54)
    const run = paragraphs[0]?.runs[0]
    expect(run?.kind === 'text' && run.css['font-size']).toBe('40px')
  })

  it('turns parsed paragraphs back into runs in points and keeps paragraph properties', () => {
    const parsed: ParsedParagraph[] = [
      { props: JSON.stringify({ level: 0, align: 'center' }), runs: [{ kind: 'text', text: 'Hi', bold: true, sizePx: 40 }, { kind: 'break' }, { kind: 'field', json: JSON.stringify({ kind: 'field', field: 'slidenum', text: '1' }) }] },
    ]
    const result = fromParsed(parsed, 2, { paragraphs: [], anchor: 'middle' })
    expect(result.anchor).toBe('middle')
    expect(result.paragraphs[0]?.align).toBe('center')
    expect(result.paragraphs[0]?.runs).toEqual([{ kind: 'text', text: 'Hi', bold: true, size: 20 }, { kind: 'break' }, { kind: 'field', field: 'slidenum', text: '1' }])
  })

  it('keeps one empty paragraph when everything was deleted', () => {
    expect(fromParsed([], 1, { paragraphs: [] }).paragraphs).toEqual([{ level: 0, runs: [] }])
  })
})

describe('geometry and present keys', () => {
  it('resolves placeholder geometry from the layout of the slide', () => {
    const model = sample()
    const body = model.slides[0]?.shapes[1]
    const layout = model.layouts[1]
    expect(body && geometryOf(body, layout)?.y).toBe(1825625)
    expect(body && geometryOf(body, undefined)).toBeNull()
  })

  it('maps arrow keys, space, page keys, home and end to slides', () => {
    expect(nextIndex('ArrowRight', 0, 3)).toBe(1)
    expect(nextIndex(' ', 2, 3)).toBe(2)
    expect(nextIndex('PageDown', 0, 3)).toBe(1)
    expect(nextIndex('PageUp', 2, 3)).toBe(1)
    expect(nextIndex('ArrowLeft', 0, 3)).toBe(0)
    expect(nextIndex('End', 0, 3)).toBe(2)
    expect(nextIndex('Home', 2, 3)).toBe(0)
    expect(nextIndex('x', 1, 3)).toBeNull()
  })
})

describe('links and text styles', () => {
  it('accepts web and mail links and rejects scripts', () => {
    expect(normalizeLink('example.org')).toBe('https://example.org')
    expect(normalizeLink('mailto:a@b.de')).toBe('mailto:a@b.de')
    expect(normalizeLink('javascript:alert(1)')).toBeNull()
    expect(safeLink('javascript:alert(1)')).toBe(false)
    expect(safeLink('https://a.b')).toBe(true)
  })

  it('takes sizes from the master styles and the layout override of the placeholder', () => {
    const model = sample()
    const title = defaultsFor({ type: 'title', idx: null }, model.theme, model.layouts[1])
    expect(title.size(0)).toBe(44)
    const body = defaultsFor({ type: 'body', idx: 1 }, model.theme, model.layouts[1])
    expect(body.size(0)).toBe(26)
    expect(body.size(1)).toBe(24)
    expect(body.marker({ level: 0, runs: [] })).toBe('•')
    expect(body.marker({ level: 0, runs: [], bullet: { kind: 'none' } })).toBeNull()
    const layout = { ...model.layouts[0], placeholders: [{ type: 'ctrTitle', idx: null, geometry: null, prompt: null, level: { size: 60, align: 'center' } }] }
    const centered = defaultsFor({ type: 'ctrTitle', idx: null }, model.theme, layout)
    expect(centered.size(0)).toBe(60)
    expect(centered.align(undefined)).toBe('center')
  })

  it('keeps a link on the run when editing', () => {
    const parsed: ParsedParagraph[] = [{ props: null, runs: [{ kind: 'text', text: 'site', href: 'https://example.org' }] }]
    expect(fromParsed(parsed, 1, { paragraphs: [] }).paragraphs[0]?.runs[0]).toEqual({ kind: 'text', text: 'site', href: 'https://example.org' })
  })
})
