export type ContactsView =
  | { kind: 'list'; label: string | null; book: string | null }
  | { kind: 'detail'; book: string; uid: string }
  | { kind: 'edit'; book: string; uid: string }
  | { kind: 'new'; book: string | null }
  | { kind: 'merge'; book: string | null }
  | { kind: 'import'; book: string | null }

const BASE = '/contacts'

export function viewOf(url: string): ContactsView {
  const params = new URL(url, 'http://local').searchParams
  const book = params.get('book')
  const uid = params.get('uid')
  const mode = params.get('mode')
  if (mode === 'new') return { kind: 'new', book }
  if (mode === 'merge') return { kind: 'merge', book }
  if (mode === 'import') return { kind: 'import', book }
  if (book && uid && mode === 'edit') return { kind: 'edit', book, uid }
  if (book && uid) return { kind: 'detail', book, uid }
  return { kind: 'list', label: params.get('label'), book }
}

export function hrefOf(view: ContactsView): string {
  const params = new URLSearchParams()
  if (view.kind === 'list') {
    if (view.label) params.set('label', view.label)
    if (view.book) params.set('book', view.book)
  } else if (view.kind === 'detail' || view.kind === 'edit') {
    params.set('book', view.book)
    params.set('uid', view.uid)
    if (view.kind === 'edit') params.set('mode', 'edit')
  } else {
    params.set('mode', view.kind)
    if (view.book) params.set('book', view.book)
  }
  const text = params.toString()
  return text ? `${BASE}?${text}` : BASE
}

export function isSameView(a: ContactsView, b: ContactsView): boolean {
  return hrefOf(a) === hrefOf(b)
}
