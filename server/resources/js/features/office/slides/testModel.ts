import type { SlidesModel } from './model'

export function sample(): SlidesModel {
  const body = (text: string) => ({ paragraphs: [{ level: 0, runs: [{ kind: 'text' as const, text }] }] })
  return {
    kind: 'presentation',
    size: { cx: 12192000, cy: 6858000 },
    theme: { colors: { dk1: '#000000', lt1: '#FFFFFF', accent1: '#4472C4' }, majorFont: 'Arial', minorFont: 'Arial', textStyles: { title: [{ size: 44 }], body: [{ size: 26, bullet: true }, { size: 24 }] } },
    layouts: [
      { id: 'slideLayout1', name: 'Title Slide', background: null, decor: [], placeholders: [{ type: 'ctrTitle', idx: null, geometry: { x: 1524000, y: 1122363, cx: 9144000, cy: 2387600 }, prompt: null }] },
      { id: 'slideLayout2', name: 'Title and Content', background: null, decor: [], placeholders: [{ type: 'title', idx: null, geometry: { x: 838200, y: 365125, cx: 10515600, cy: 1325563 }, prompt: null }, { type: 'body', idx: 1, geometry: { x: 838200, y: 1825625, cx: 10515600, cy: 4351338 }, prompt: null }] },
      { id: 'slideLayout3', name: 'Blank', background: null, decor: [], placeholders: [] },
    ],
    slides: [
      {
        id: 's1', layoutId: 'slideLayout2', hidden: false, hasTransition: false, background: null, notes: null,
        shapes: [
          { kind: 'text', id: 'sh2', name: 'Title 1', geometry: { x: 0, y: 0, cx: 1000, cy: 500 }, placeholder: { type: 'title', idx: null }, preset: null, fill: null, line: null, text: body('Hello') },
          { kind: 'text', id: 'sh3', name: 'Empty body', geometry: null, placeholder: { type: 'body', idx: 1 }, preset: null, fill: null, line: null, text: { paragraphs: [{ level: 0, runs: [] }] } },
          { kind: 'line', id: 'sh4', name: 'Line', geometry: null, start: { x: 0, y: 0 }, end: { x: 10, y: 10 }, line: { color: '#000000', width: 1 }, head: null, tail: null },
        ],
      },
      { id: 's2', layoutId: 'slideLayout3', hidden: false, hasTransition: false, background: null, notes: null, shapes: [] },
    ],
  }
}
