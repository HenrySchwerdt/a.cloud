import { newId } from '../schema/units'
import type { DocComment, DocNode, HeaderFooter, PageSetup } from '../wire'

type Kind = HeaderFooter['kind']
type Variant = HeaderFooter['variant']

export const emptyHeaderDoc = (): DocNode => ({ type: 'doc', content: [{ type: 'paragraph', attrs: { id: newId() } }] })

export function plainDoc(prefix: string, text: string): DocNode {
  return { type: 'doc', content: [{ type: 'paragraph', attrs: { id: `${prefix}.b0` }, content: text === '' ? [] : [{ type: 'text', text }] }] }
}

export function commentText(doc: DocNode): string {
  const parts: string[] = []
  const walk = (node: DocNode) => {
    if (typeof node.text === 'string') parts.push(node.text)
    node.content?.forEach(walk)
    if (node.type === 'paragraph') parts.push('\n')
  }
  walk(doc)
  return parts.join('').trim()
}

export type CommentStore = { get: () => DocComment[]; set: (comments: DocComment[]) => void }

export class Extras {
  private headers: HeaderFooter[]
  author = ''
  private bands = { header: 0, footer: 0 }
  private cached: { page: PageSetup; bands: { header: number; footer: number }; result: PageSetup } | null = null

  setBand(kind: Kind, points: number): void {
    const rounded = Math.round(points)
    if (this.bands[kind] === rounded) return
    this.bands = { ...this.bands, [kind]: rounded }
    this.layout()
  }

  effective(page: PageSetup): PageSetup {
    if (this.cached && this.cached.page === page && this.cached.bands === this.bands) return this.cached.result
    const top = Math.max(page.margin.top, page.margin.top / 2 + (this.bands.header > 0 ? this.bands.header + 8 : 0))
    const bottom = Math.max(page.margin.bottom, page.margin.bottom / 2 + (this.bands.footer > 0 ? this.bands.footer + 8 : 0))
    const result = top === page.margin.top && bottom === page.margin.bottom ? page : { ...page, margin: { ...page.margin, top, bottom } }
    this.cached = { page, bands: this.bands, result }
    return result
  }

  constructor(
    initial: { headers: HeaderFooter[] },
    private readonly changed: () => void,
    private readonly store: CommentStore,
    private readonly layout: () => void,
  ) {
    this.headers = initial.headers ?? []
  }

  getHeaders = (): HeaderFooter[] => this.headers

  getComments = (): DocComment[] => this.store.get()

  private setHeaders(headers: HeaderFooter[]): void {
    this.headers = headers
    const gone = (['header', 'footer'] as const).filter((kind) => this.bands[kind] > 0 && !headers.some((item) => item.kind === kind))
    for (const kind of gone) this.bands = { ...this.bands, [kind]: 0 }
    this.changed()
    if (gone.length > 0) this.layout()
  }

  private setComments(comments: DocComment[]): void {
    this.store.set(comments)
  }

  find(kind: Kind, variant: Variant): HeaderFooter | undefined {
    return this.headers.find((item) => item.kind === kind && item.variant === variant)
  }

  ensure(kind: Kind, variant: Variant): HeaderFooter {
    const known = this.find(kind, variant)
    if (known) return known
    const created: HeaderFooter = { id: `n_${newId()}`, kind, variant, doc: emptyHeaderDoc() }
    this.setHeaders([...this.headers, created])
    return created
  }

  setDoc(id: string, doc: DocNode): void {
    this.setHeaders(this.headers.map((item) => (item.id === id ? { ...item, doc } : item)))
  }

  differentFirstPage(): boolean {
    return this.headers.some((item) => item.variant === 'first')
  }

  setDifferentFirstPage(on: boolean): void {
    if (!on) return this.setHeaders(this.headers.filter((item) => item.variant !== 'first'))
    const created: HeaderFooter[] = (['header', 'footer'] as const).filter((kind) => !this.find(kind, 'first')).map((kind) => ({ id: `n_${newId()}`, kind, variant: 'first', doc: emptyHeaderDoc() }))
    this.setHeaders([...this.headers, ...created])
  }

  differentOddEven(): boolean {
    return this.headers.some((item) => item.variant === 'even')
  }

  setDifferentOddEven(on: boolean): void {
    if (!on) return this.setHeaders(this.headers.filter((item) => item.variant !== 'even'))
    const created: HeaderFooter[] = (['header', 'footer'] as const).filter((kind) => !this.find(kind, 'even')).map((kind) => ({ id: `n_${newId()}`, kind, variant: 'even', doc: emptyHeaderDoc() }))
    this.setHeaders([...this.headers, ...created])
  }

  remove(kind: Kind): void {
    this.setHeaders(this.headers.filter((item) => item.kind !== kind))
  }

  nextCommentId(): string {
    const numbers = this.getComments().map((item) => Number(item.id)).filter((value) => Number.isFinite(value))
    return String(Math.max(-1, ...numbers) + 1)
  }

  addComment(id: string, text: string, parent?: string): void {
    const comment: DocComment = { id, author: this.author, date: new Date().toISOString().replace(/\.\d+Z$/, 'Z'), doc: plainDoc(`c${id}`, text), resolved: false, ...(parent ? { parent } : {}) }
    this.setComments([...this.getComments(), comment])
  }

  editComment(id: string, text: string): void {
    this.setComments(this.getComments().map((item) => (item.id === id ? { ...item, doc: plainDoc(`c${id}`, text) } : item)))
  }

  setResolved(id: string, resolved: boolean): void {
    this.setComments(this.getComments().map((item) => (item.id === id || item.parent === id ? { ...item, resolved } : item)))
  }

  removeThread(id: string): string[] {
    const gone = new Set(this.getComments().filter((item) => item.id === id || item.parent === id).map((item) => item.id))
    this.setComments(this.getComments().filter((item) => !gone.has(item.id)))
    return [...gone]
  }

  removeReply(id: string): void {
    this.setComments(this.getComments().filter((item) => item.id !== id))
  }
}
