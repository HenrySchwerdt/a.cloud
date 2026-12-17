import { dropCursor } from 'prosemirror-dropcursor'
import { gapCursor } from 'prosemirror-gapcursor'
import { history, redo, undo } from 'prosemirror-history'
import type { Node as PmNode } from 'prosemirror-model'
import { EditorState, type Command, type Plugin, type Transaction } from 'prosemirror-state'
import { CellSelection, tableEditing } from 'prosemirror-tables'
import { EditorView } from 'prosemirror-view'
import { docComments } from '../commands/comments'
import { editorClick } from './clicks'
import type { LoadedDocument } from '../model/load'
import { serializeDocument } from '../model/serialize'
import { listMarkers } from '../plugins/listMarkers'
import { tableWidths } from '../plugins/tableWidths'
import { paintFormat } from '../plugins/paintFormat'
import { uniqueIds } from '../plugins/uniqueIds'
import { commentMarks, commentMarksKey } from '../plugins/commentMarks'
import { Extras } from './Extras'
import type { DocumentModel, PageSetup } from '../wire'
import { sanitizePastedHtml } from '../paste/sanitize'
import { StyleResolver } from '../schema/styles'
import { clearFind, replaceAll, replaceCurrent, selectMatch, setFind, stepFind, findStateOf, type FindHost } from './findActions'
import { usedFonts } from './usedFonts'
import { pageSheetText, styleSheetText } from '../schema/styleSheet'
import { StyleSheetHost } from './StyleSheetHost'
import { defaultsFrom, replaceStyle, styleFromSelection } from './styleEdit'
import type { DocComment, DocDefaults, DocStyle } from '../wire'
import { listInputRules } from './inputRules'
import { findKey, findPlugin, type FindState } from '../find/findPlugin'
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
  readonly extras: Extras
  private readOnly: boolean
  private readonly listeners = new Set<Listener>()

  constructor(private readonly options: EngineOptions) {
    const { loaded } = options
    this.page = loaded.page
    this.styles = loaded.styles
    this.defaults = loaded.defaults
    this.currentResolver = loaded.resolver
    this.readOnly = options.readOnly
    this.extras = new Extras(loaded.rest, () => this.extrasChanged(), { get: () => docComments(this.state.doc), set: (comments) => this.setComments(comments) }, () => this.relayout())
    this.state = EditorState.create({ doc: loaded.doc, plugins: this.plugins() })
    this.toolbar = computeToolbarState(this.state, loaded.resolver)
    this.outline = computeOutline(this.state.doc)
  }

  private plugins(): Plugin[] {
    const paged = this.options.paginate === false || this.options.compact ? [] : [paginationPlugin({ geometry: () => pageGeometry(this.getEffectivePage()), onLayout: (pages) => this.setPages(pages) })]
    const own = this.options.plugins ?? []
<<<<<<< HEAD
    return [...own, history(), listInputRules(), ...editingKeymaps(), uniqueIds, commentMarks, tableWidths, paintFormat, listMarkers, findPlugin, ...paged, tableEditing(), dropCursor({ color: 'var(--primary)' }), gapCursor()]
=======
    return [...own, history(), listInputRules(), ...editingKeymaps(), uniqueIds, tableWidths, paintFormat, listMarkers, findPlugin, ...paged, tableEditing(), dropCursor({ color: 'var(--primary)' }), gapCursor()]
>>>>>>> facb56314b674694966cc47d1dce81eb48300325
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

  private notifyAll(): void {
    this.listeners.forEach((listener) => listener())
  }

  private extrasChanged(): void {
    this.options.onChange()
    this.notifyAll()
  }

  private relayout(): void {
    this.apply(this.state.tr.setMeta(paginationKey, { refresh: true }).setMeta('addToHistory', false))
    this.notifyAll()
  }

  private setComments(comments: DocComment[]): void {
    this.apply(this.state.tr.setDocAttribute('comments', comments))
    this.notifyAll()
  }

  setActiveComment(id: string | null): void {
    this.apply(this.state.tr.setMeta(commentMarksKey, { active: id }).setMeta('addToHistory', false))
  }

  isReadOnly = (): boolean => this.readOnly
  getActiveComment = (): string | null => commentMarksKey.getState(this.state)?.active ?? null
  getEffectivePage = (): PageSetup => this.extras.effective(this.page)
  getFind = (): FindState => findStateOf(this.findHost)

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
        mousedown: (editorView, event) => editorClick(this, editorView, event),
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

  private apply(tr: Transaction): void {
    const next = this.state.apply(tr)
    const before = this.state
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
    if (tr.getMeta(commentMarksKey) || tr.getMeta(findKey) || (tr.selectionSet && (before.selection instanceof CellSelection || next.selection instanceof CellSelection)) || (tr.docChanged && this.getFind().query.length > 0)) notify = true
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
    const ran = command(this.state, (tr) => this.apply(tr), this.view ?? undefined)
    if (this.view && !this.view.hasFocus()) this.view.focus()
    return ran
  }

  undo = (): boolean => this.exec(undo)
  redo = (): boolean => this.exec(redo)

  can(command: Command): boolean {
    return command(this.state, undefined, this.view ?? undefined)
  }

  setReadOnly(readOnly: boolean): void {
    this.readOnly = readOnly
    this.view?.setProps({ editable: () => !readOnly })
  }

  setPage(page: PageSetup): void {
    this.page = page
    this.sheet.update(this.sheetText())
    this.apply(this.state.tr.setMeta(paginationKey, { refresh: true }).setMeta('addToHistory', false))
    this.listeners.forEach((listener) => listener())
    this.options.onChange()
  }

  private readonly findHost: FindHost = { state: () => this.state, dispatch: (tr) => this.apply(tr) }

  setFind = (query: string, matchCase: boolean, wholeWord = this.getFind().wholeWord): void => setFind(this.findHost, query, matchCase, wholeWord)
  clearFind = (): void => clearFind(this.findHost)
  selectMatch = (index: number): void => selectMatch(this.findHost, index)
  stepFind = (direction: 1 | -1): void => stepFind(this.findHost, direction)
  replaceCurrent = (replacement: string): void => replaceCurrent(this.findHost, replacement)
  replaceAll = (replacement: string): number => replaceAll(this.findHost, replacement)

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

  resetStyles = (): void => this.restyle(this.options.loaded.styles, this.options.loaded.defaults)

  usedFonts = (): string[] => usedFonts(this.state.doc)

  currentDoc = (): PmNode => this.state.doc

  model(): DocumentModel {
    const { loaded } = this.options
    return serializeDocument(this.state.doc, { styles: this.styles, defaults: this.defaults, page: this.page, rest: { ...loaded.rest, headers: this.extras.getHeaders(), comments: this.extras.getComments() } })
  }
}
