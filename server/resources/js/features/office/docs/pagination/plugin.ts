import type { Node as PmNode } from 'prosemirror-model'
import { Plugin, PluginKey } from 'prosemirror-state'
import { Decoration, DecorationSet, type EditorView } from 'prosemirror-view'
import { frame } from '@/ui/timers'
import styles from '../docs.module.css'
import { measureBlocks, type Gap, type Measured } from './measure'
import { paginate, type Break, type Geometry } from './paginate'

export type PaginationState = { gaps: DecorationSet; pages: number; epoch: number }

type PaginationMeta = { refresh: true } | { gaps: DecorationSet; pages: number }

export const paginationKey = new PluginKey<PaginationState>('pagination')

type Callbacks = { geometry: () => Geometry; onLayout: (pages: number) => void }

function gapElement(view: EditorView, tag: 'div' | 'span', className: string, height: number): HTMLElement {
  const element = view.dom.ownerDocument.createElement(tag)
  element.className = className
  element.dataset.gap = 'true'
  element.setAttribute('aria-hidden', 'true')
  element.contentEditable = 'false'
  element.style.height = `${height}px`
  return element
}

function blockGap(height: number): (view: EditorView) => HTMLElement {
  return (view) => gapElement(view, 'div', styles.gapBlock ?? '', height)
}

function inlineGap(height: number): (view: EditorView) => HTMLElement {
  return (view) => gapElement(view, 'span', styles.gapInline ?? '', height)
}

function rowGap(height: number, columns: number): (view: EditorView) => HTMLElement {
  return (view) => {
    const owner = view.dom.ownerDocument
    const row = owner.createElement('tr')
    row.className = styles.gapRow ?? ''
    row.dataset.gap = 'true'
    row.setAttribute('aria-hidden', 'true')
    row.style.height = `${height}px`
    const cell = owner.createElement('td')
    cell.colSpan = columns
    cell.style.height = `${height}px`
    row.append(cell)
    return row
  }
}

function columnCount(table: PmNode): number {
  const first = table.firstChild
  if (!first) return 1
  let total = 0
  first.forEach((cell) => {
    total += Number(cell.attrs.colspan) || 1
  })
  return Math.max(1, total)
}

function widgetFor(view: EditorView, measured: Measured, entry: Break): Decoration | null {
  const offset = measured.offsets[entry.block]
  const node = measured.nodes[entry.block]
  if (offset === undefined || !node) return null
  const spec = { height: entry.height, side: -1, ignoreSelection: true, key: `gap-${entry.height.toFixed(1)}-${entry.line ?? 'b'}-${entry.block}` }
  if (entry.line === null) return Decoration.widget(offset, blockGap(entry.height), spec)
  if (node.type.name === 'table') {
    let pos = offset + 1
    for (let index = 0; index < entry.line; index += 1) pos += node.child(index).nodeSize
    return Decoration.widget(pos, rowGap(entry.height, columnCount(node)), spec)
  }
  const probe = measured.probes.get(entry.block)?.[entry.line]
  const found = probe ? view.posAtCoords({ left: probe.x, top: probe.y }) : null
  if (!found || found.pos <= offset + 1 || found.pos >= offset + node.nodeSize - 1) return null
  return Decoration.widget(found.pos, inlineGap(entry.height), spec)
}

export function gapsOf(set: DecorationSet): Gap[] {
  return set
    .find()
    .map((decoration) => ({ pos: decoration.from, height: Number(decoration.spec.height) || 0 }))
    .sort((a, b) => a.pos - b.pos)
}

function sameGaps(a: readonly Gap[], b: readonly Gap[]): boolean {
  return a.length === b.length && a.every((gap, index) => gap.pos === b[index]?.pos && Math.abs(gap.height - (b[index]?.height ?? 0)) < 0.5)
}

function runPagination(view: EditorView, callbacks: Callbacks): void {
  const current = paginationKey.getState(view.state)
  if (!current) return
  const previous = gapsOf(current.gaps)
  const measured = measureBlocks(view, previous)
  const result = paginate(measured.metrics, callbacks.geometry())
  const widgets = result.breaks.flatMap((entry) => {
    const widget = widgetFor(view, measured, entry)
    return widget ? [widget] : []
  })
  const set = DecorationSet.create(view.state.doc, widgets)
  if (!sameGaps(previous, gapsOf(set))) view.dispatch(view.state.tr.setMeta(paginationKey, { gaps: set, pages: result.pages }).setMeta('addToHistory', false))
  else if (current.pages !== result.pages) view.dispatch(view.state.tr.setMeta(paginationKey, { gaps: current.gaps, pages: result.pages }).setMeta('addToHistory', false))
  callbacks.onLayout(result.pages)
}

export function paginationPlugin(callbacks: Callbacks): Plugin<PaginationState> {
  return new Plugin<PaginationState>({
    key: paginationKey,
    state: {
      init: () => ({ gaps: DecorationSet.empty, pages: 1, epoch: 0 }),
      apply: (tr, value) => {
        const meta: PaginationMeta | undefined = tr.getMeta(paginationKey)
        if (meta && 'refresh' in meta) return { ...value, epoch: value.epoch + 1 }
        if (meta) return { ...meta, epoch: value.epoch }
        return tr.docChanged ? { ...value, gaps: value.gaps.map(tr.mapping, tr.doc) } : value
      },
    },
    props: { decorations: (state) => paginationKey.getState(state)?.gaps ?? null },
    view: (view) => {
      let cancel: (() => void) | null = null
      const schedule = () => {
        cancel?.()
        cancel = frame(() => {
          cancel = null
          runPagination(view, callbacks)
        })
      }
      const fonts = view.dom.ownerDocument.fonts
      fonts.addEventListener('loadingdone', schedule)
      schedule()
      return {
        update: (updated, previous) => {
          if (updated.state.doc !== previous.doc || paginationKey.getState(updated.state)?.epoch !== paginationKey.getState(previous)?.epoch) schedule()
        },
        destroy: () => {
          cancel?.()
          fonts.removeEventListener('loadingdone', schedule)
        },
      }
    },
  })
}
