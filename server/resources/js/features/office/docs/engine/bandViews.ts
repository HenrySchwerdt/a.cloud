import { baseKeymap } from 'prosemirror-commands'
import { history, redo, undo } from 'prosemirror-history'
import { keymap } from 'prosemirror-keymap'
import type { Node as PmNode, Schema } from 'prosemirror-model'
import { EditorState } from 'prosemirror-state'
import { EditorView } from 'prosemirror-view'
import { toggle } from '../commands/marks'

export function withPageNumbers(node: PmNode | null, schema: Schema, page: number, total: number): PmNode | null {
  if (!node) return null
  const field = schema.nodes.field
  if (!field) return node
  const tr = EditorState.create({ doc: node }).tr
  node.descendants((child, pos) => {
    if (child.type !== field) return true
    const kind = child.attrs.field
    tr.setNodeMarkup(pos, undefined, { ...child.attrs, text: String(kind === 'NUMPAGES' || kind === 'SECTIONPAGES' ? total : page) })
    return false
  })
  return tr.doc
}

export function mountReadOnly(element: HTMLElement | null, node: PmNode | null): (() => void) | undefined {
  if (!element || !node) return undefined
  const view = new EditorView(element, { state: EditorState.create({ doc: node }), editable: () => false })
  return () => view.destroy()
}

export type BandEditorOptions = { label: string; onDoc: (doc: PmNode) => void; onClose: () => void }

export function mountEditor(element: HTMLElement | null, node: PmNode | null, options: BandEditorOptions, hold: { current: EditorView | null }): (() => void) | undefined {
  if (!element || !node) return undefined
  const editor: EditorView = new EditorView(element, {
    state: EditorState.create({
      doc: node,
      plugins: [history(), keymap({ 'Mod-z': undo, 'Mod-y': redo, 'Mod-Shift-z': redo, 'Mod-b': toggle('bold'), 'Mod-i': toggle('italic'), 'Mod-u': toggle('underline'), Escape: () => (options.onClose(), true) }), keymap(baseKeymap)],
    }),
    dispatchTransaction: (tr) => {
      const next = editor.state.apply(tr)
      editor.updateState(next)
      if (tr.docChanged) options.onDoc(next.doc)
    },
    attributes: { role: 'textbox', 'aria-multiline': 'true', 'aria-label': options.label },
  })
  hold.current = editor
  editor.focus()
  return () => {
    hold.current = null
    editor.destroy()
  }
}
