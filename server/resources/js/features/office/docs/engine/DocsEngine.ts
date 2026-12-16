import { dropCursor } from 'prosemirror-dropcursor'
import { gapCursor } from 'prosemirror-gapcursor'
import { history, redo, undo } from 'prosemirror-history'
import type { Node as PmNode } from 'prosemirror-model'
import { EditorState, TextSelection, type Command, type Plugin, type Transaction } from 'prosemirror-state'
import { tableEditing } from 'prosemirror-tables'
import { EditorView } from 'prosemirror-view'
import { toggleCheckAt } from '../commands/lists'
import type { LoadedDocument } from '../model/load'
import { serializeDocument } from '../model/serialize'
import { listMarkers } from '../plugins/listMarkers'
import { tableWidths } from '../plugins/tableWidths'
import { uniqueIds } from '../plugins/uniqueIds'
import type { DocumentModel, PageSetup } from '../wire'
import { sanitizePastedHtml } from '../paste/sanitize'
import { listInputRules } from './inputRules'
import { EMPTY_FIND, findKey, findPlugin, type FindState } from '../find/findPlugin'
import { currentIndex } from '../find/search'
import { computeOutline, sameOutline, type OutlineEntry } from './outline'
import { editingKeymaps } from './keymap'
import { pageGeometry } from '../pagination/geometry'
import { paginationKey, paginationPlugin } from '../pagination/plugin'
import { computeToolbarState, sameToolbar, type ToolbarState } from './toolbarState'

type Listener = () => void

export type EngineOptions = {
  loaded: LoadedDocument
  readOnly: boolean
  label: string
  lang: string
  onChange: () => void
}

export class DocsEngine {
  private state: EditorState
  private view: EditorView | null = null
  private toolbar: ToolbarState
  private page: PageSetup
  private pages = 1
  private outline: OutlineEntry[]
  private readOnly: boolean
  private readonly listeners = new Set<Listener>()

  constructor(private readonly options: EngineOptions) {
    const { loaded } = options
    this.page = loaded.page
    this.readOnly = options.readOnly
    this.state = EditorState.create({ doc: loaded.doc, plugins: this.plugins() })
    this.toolbar = computeToolbarState(this.state, loaded.resolver)
    this.outline = computeOutline(this.state.doc)
  }

  private plugins(): Plugin[] {
    return [history(), listInputRules(), ...editingKeymaps(), uniqueIds, tableWidths, listMarkers, findPlugin, paginationPlugin({ geometry: () => pageGeometry(this.page), onLayout: (pages) => this.setPages(pages) }), tableEditing(), dropCursor({ color: 'var(--mui-palette-primary-main)' }), gapCursor()]
  }

  get resolver() {
    return this.options.loaded.resolver
  }

  get loaded(): LoadedDocument {
    return this.options.loaded
  }

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  getToolbar = (): ToolbarState => this.toolbar

  getPage = (): PageSetup => this.page

  getPages = (): number => this.pages

  getOutline = (): OutlineEntry[] => this.outline

  getFind = (): FindState => findKey.getState(this.state) ?? EMPTY_FIND

  private setPages(pages: number): void {
    if (pages === this.pages) return
    this.pages = pages
    this.listeners.forEach((listener) => listener())
  }

  getView(): EditorView | null {
    return this.view
  }

  getState(): EditorState {
    return this.state
  }

  attach = (element: HTMLElement | null): (() => void) | undefined => {
    if (!element) return undefined
    const view = new EditorView(element, {
      state: this.state,
      editable: () => !this.readOnly,
      transformPastedHTML: (html) => sanitizePastedHtml(html),
      dispatchTransaction: (tr) => this.apply(tr),
      attributes: { role: 'textbox', 'aria-multiline': 'true', 'aria-label': this.options.label, lang: this.options.lang, spellcheck: 'true' },
      handleDOMEvents: {
        mousedown: (editorView, event) => this.markerClick(editorView, event),
      },
    })
    this.view = view
    return () => {
      view.destroy()
      this.view = null
    }
  }

  private markerClick(view: EditorView, event: MouseEvent): boolean {
    const target = event.target
    if (!(target instanceof HTMLElement) || target.dataset.check === undefined || event.offsetX > 28) return false
    const found = view.posAtCoords({ left: event.clientX, top: event.clientY })
    if (!found) return false
    const $pos = view.state.doc.resolve(found.pos)
    this.exec(toggleCheckAt($pos.before()))
    event.preventDefault()
    return true
  }

  private apply(tr: Transaction): void {
    const next = this.state.apply(tr)
    this.state = next
    this.view?.updateState(next)
    let notify = false
    if (tr.docChanged) {
      this.options.onChange()
      const outline = computeOutline(next.doc)
      if (!sameOutline(outline, this.outline)) {
        this.outline = outline
        notify = true
      }
    }
    if (tr.getMeta(findKey) || (tr.docChanged && this.getFind().query.length > 0)) notify = true
    const toolbar = computeToolbarState(next, this.options.loaded.resolver)
    if (!sameToolbar(toolbar, this.toolbar)) {
      this.toolbar = toolbar
      notify = true
    }
    if (notify) this.listeners.forEach((listener) => listener())
  }

  exec(command: Command): boolean {
    const view = this.view
    const ran = command(this.state, (tr) => this.apply(tr), view ?? undefined)
    if (view && !view.hasFocus()) view.focus()
    return ran
  }

  can(command: Command): boolean {
    return command(this.state, undefined, this.view ?? undefined)
  }

  undo = (): boolean => this.exec(undo)

  redo = (): boolean => this.exec(redo)

  setReadOnly(readOnly: boolean): void {
    this.readOnly = readOnly
    this.view?.setProps({ editable: () => !this.readOnly })
  }

  setPage(page: PageSetup): void {
    this.page = page
    this.apply(this.state.tr.setMeta(paginationKey, { refresh: true }).setMeta('addToHistory', false))
    this.listeners.forEach((listener) => listener())
    this.options.onChange()
  }

  setFind(query: string, matchCase: boolean): void {
    const from = this.state.selection.from
    this.apply(this.state.tr.setMeta(findKey, { query, matchCase, current: 0 }))
    const find = this.getFind()
    if (find.matches.length > 0) this.selectMatch(currentIndex(find.matches, from))
  }

  clearFind(): void {
    this.apply(this.state.tr.setMeta(findKey, { query: '', matchCase: false, current: 0 }))
  }

  selectMatch(index: number): void {
    const find = this.getFind()
    const match = find.matches[index]
    if (!match) return
    const tr = this.state.tr.setMeta(findKey, { query: find.query, matchCase: find.matchCase, current: index })
    this.apply(tr.setSelection(TextSelection.create(tr.doc, match.from, match.to)).scrollIntoView())
  }

  stepFind(direction: 1 | -1): void {
    const find = this.getFind()
    if (find.matches.length === 0) return
    this.selectMatch((find.current + direction + find.matches.length) % find.matches.length)
  }

  replaceCurrent(replacement: string): void {
    const find = this.getFind()
    const match = find.matches[find.current]
    if (!match) return
    const next = find.current
    this.apply(this.state.tr.insertText(replacement, match.from, match.to))
    this.selectMatch(Math.min(next, Math.max(0, this.getFind().matches.length - 1)))
  }

  replaceAll(replacement: string): number {
    const { matches } = this.getFind()
    if (matches.length === 0) return 0
    const tr = this.state.tr
    for (const match of [...matches].reverse()) tr.insertText(replacement, match.from, match.to)
    this.apply(tr)
    return matches.length
  }

  currentDoc(): PmNode {
    return this.state.doc
  }

  model(): DocumentModel {
    const { loaded } = this.options
    return serializeDocument(this.state.doc, { styles: loaded.styles, defaults: loaded.defaults, page: this.page, rest: loaded.rest })
  }
}
