import { dropCursor } from 'prosemirror-dropcursor'
import { gapCursor } from 'prosemirror-gapcursor'
import { history, redo, undo } from 'prosemirror-history'
import type { Node as PmNode } from 'prosemirror-model'
import { EditorState, type Command, type Plugin, type Transaction } from 'prosemirror-state'
import { tableEditing } from 'prosemirror-tables'
import { EditorView } from 'prosemirror-view'
import { toggleCheckAt } from '../commands/lists'
import type { LoadedDocument } from '../model/load'
import { serializeDocument } from '../model/serialize'
import { listMarkers } from '../plugins/listMarkers'
import { tableWidths } from '../plugins/tableWidths'
import { paintFormat } from '../plugins/paintFormat'
import { uniqueIds } from '../plugins/uniqueIds'
import type { DocumentModel, PageSetup } from '../wire'
import { sanitizePastedHtml } from '../paste/sanitize'
import { StyleResolver } from '../schema/styles'
import { replaceAllTr, selectMatchTr } from '../find/findOps'
import { usedFonts } from './usedFonts'
import { pageSheetText, styleSheetText } from '../schema/styleSheet'
import { StyleSheetHost } from './StyleSheetHost'
import { defaultsFrom, replaceStyle, styleFromSelection } from './styleEdit'
import type { DocDefaults, DocStyle } from '../wire'
import { listInputRules } from './inputRules'
import { EMPTY_FIND, findKey, findPlugin, type FindState } from '../find/findPlugin'
import { currentIndex } from '../find/search'
import { computeOutline, sameOutline, type OutlineEntry } from './outline'
import { editingKeymaps } from './keymap'
import { tableAt } from '../table/tableOps'
import { measureTable, sameLayout, type TableLayout } from '../table/layout'
import { measureImage, sameImageLayout, type ImageLayout } from '../image/layout'
import { selectedImage } from '../image/imageOps'
import { frame } from '@/ui/timers'
import { pageGeometry } from '../pagination/geometry'
import { paginationKey, paginationPlugin } from '../pagination/plugin'
import { computeToolbarState, sameToolbar, type ToolbarState } from './toolbarState'

type Listener = () => void

export type EngineOptions = {
  loaded: LoadedDocument
  readOnly: boolean
  label: string
  lang: string
  compact?: boolean
  onChange: () => void
  paginate?: boolean
  plugins?: Plugin[]
}

export class DocsEngine {
  private state: EditorState
  private view: EditorView | null = null
  private toolbar: ToolbarState
  private page: PageSetup
  private pages = 1
  private outline: OutlineEntry[]
  private tableLayout: TableLayout | null = null
  private imageLayout: ImageLayout | null = null
  private cancelMeasure: (() => void) | null = null
  private styles: DocStyle[]
  private defaults: DocDefaults
  private currentResolver: StyleResolver
  private readonly sheet = new StyleSheetHost()
  private readOnly: boolean
  private readonly listeners = new Set<Listener>()

  constructor(private readonly options: EngineOptions) {
    const { loaded } = options
    this.page = loaded.page
    this.styles = loaded.styles
    this.defaults = loaded.defaults
    this.currentResolver = loaded.resolver
    this.readOnly = options.readOnly
    this.state = EditorState.create({ doc: loaded.doc, plugins: this.plugins() })
    this.toolbar = computeToolbarState(this.state, loaded.resolver)
    this.outline = computeOutline(this.state.doc)
  }

  private plugins(): Plugin[] {
    const paged = this.options.paginate === false || this.options.compact ? [] : [paginationPlugin({ geometry: () => pageGeometry(this.page), onLayout: (pages) => this.setPages(pages) })]
    const own = this.options.plugins ?? []
    return [...own, history(), listInputRules(), ...editingKeymaps(), uniqueIds, tableWidths, paintFormat, listMarkers, findPlugin, ...paged, tableEditing(), dropCursor({ color: 'var(--mui-palette-primary-main)' }), gapCursor()]
  }

  get resolver(): StyleResolver {
    return this.currentResolver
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

  getTableLayout = (): TableLayout | null => this.tableLayout

  getImageLayout = (): ImageLayout | null => this.imageLayout

  getFind = (): FindState => findKey.getState(this.state) ?? EMPTY_FIND

  private setPages(pages: number): void {
    if (pages === this.pages) return
    this.pages = pages
    this.listeners.forEach((listener) => listener())
  }

  getView = (): EditorView | null => this.view

  getState = (): EditorState => this.state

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
    this.sheet.install(element, this.sheetText())
    return () => {
      view.destroy()
      this.sheet.remove()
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
    const toolbar = computeToolbarState(next, this.currentResolver)
    if (!sameToolbar(toolbar, this.toolbar)) {
      this.toolbar = toolbar
      notify = true
    }
    if (notify) this.listeners.forEach((listener) => listener())
    this.scheduleTableMeasure(next)
  }

  private scheduleTableMeasure(state: EditorState): void {
    const inTable = tableAt(state) !== null
    const onImage = selectedImage(state) !== null
    if (!inTable && !onImage && this.tableLayout === null && this.imageLayout === null) return
    this.cancelMeasure?.()
    this.cancelMeasure = frame(() => {
      this.cancelMeasure = null
      const view = this.view
      const layout = view ? measureTable(view) : null
      const picture = view ? measureImage(view) : null
      if (sameLayout(layout, this.tableLayout) && sameImageLayout(picture, this.imageLayout)) return
      this.tableLayout = layout
      this.imageLayout = picture
      this.listeners.forEach((listener) => listener())
    })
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
    this.sheet.update(this.sheetText())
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
    const tr = selectMatchTr(this.state, this.getFind(), index)
    if (tr) this.apply(tr)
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
    if (matches.length > 0) this.apply(replaceAllTr(this.state, matches, replacement))
    return matches.length
  }

  private sheetText(): string {
    return this.options.compact ? styleSheetText(this.currentResolver) : pageSheetText(this.currentResolver, this.page)
  }

  private restyle(styles: DocStyle[], defaults: DocDefaults): void {
    this.styles = styles
    this.defaults = defaults
    this.currentResolver = new StyleResolver(styles, defaults)
    this.sheet.update(this.sheetText())
    this.toolbar = computeToolbarState(this.state, this.currentResolver)
    this.options.onChange()
    this.listeners.forEach((listener) => listener())
    this.apply(this.state.tr.setMeta(paginationKey, { refresh: true }).setMeta('addToHistory', false))
  }

  updateStyleFromSelection(styleId: string): void {
    this.restyle(replaceStyle(this.styles, styleFromSelection(this.state, this.currentResolver, styleId)), this.defaults)
  }

  makeSelectionDefault(): void {
    const normal = styleFromSelection(this.state, this.currentResolver, 'Normal')
    this.restyle(replaceStyle(this.styles, normal), defaultsFrom(this.defaults, normal))
  }

  resetStyles(): void {
    this.restyle(this.options.loaded.styles, this.options.loaded.defaults)
  }

  usedFonts(): string[] {
    return usedFonts(this.state.doc)
  }

  currentDoc(): PmNode {
    return this.state.doc
  }

  model(): DocumentModel {
    const { loaded } = this.options
    return serializeDocument(this.state.doc, { styles: this.styles, defaults: this.defaults, page: this.page, rest: loaded.rest })
  }
}
