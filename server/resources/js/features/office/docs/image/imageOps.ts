import { NodeSelection, type Command, type EditorState } from 'prosemirror-state'
import { newId } from '../schema/units'

export type WrapMode = 'inline' | 'left' | 'right' | 'break'

function wrapOf(value: unknown): WrapMode {
  return value === 'left' || value === 'right' || value === 'break' ? value : 'inline'
}

export function selectedImage(state: EditorState): { pos: number; width: number; height: number; alt: string; wrap: WrapMode } | null {
  const { selection } = state
  if (!(selection instanceof NodeSelection) || selection.node.type.name !== 'image') return null
  return { pos: selection.from, width: Number(selection.node.attrs.width), height: Number(selection.node.attrs.height), alt: typeof selection.node.attrs.alt === 'string' ? selection.node.attrs.alt : '', wrap: wrapOf(selection.node.attrs.wrap) }
}

export function setImageSize(width: number, height: number, history: boolean): Command {
  return (state, dispatch) => {
    const found = selectedImage(state)
    const node = found ? state.doc.nodeAt(found.pos) : null
    if (!found || !node) return false
    if (dispatch) {
      const tr = state.tr.setNodeMarkup(found.pos, undefined, { ...node.attrs, width: Math.max(8, Math.round(width * 10) / 10), height: Math.max(8, Math.round(height * 10) / 10) })
      dispatch(tr.setSelection(NodeSelection.create(tr.doc, found.pos)).setMeta('addToHistory', history))
    }
    return true
  }
}

export function setImageAlt(alt: string): Command {
  return (state, dispatch) => {
    const found = selectedImage(state)
    const node = found ? state.doc.nodeAt(found.pos) : null
    if (!found || !node) return false
    if (dispatch) {
      const tr = state.tr.setNodeMarkup(found.pos, undefined, { ...node.attrs, alt })
      dispatch(tr.setSelection(NodeSelection.create(tr.doc, found.pos)))
    }
    return true
  }
}

export function deleteImage(): Command {
  return (state, dispatch) => {
    const found = selectedImage(state)
    if (!found) return false
    if (dispatch) dispatch(state.tr.deleteSelection().scrollIntoView())
    return true
  }
}

export function insertImageBlock(src: string, width: number, height: number, alt: string | null): Command {
  return (state, dispatch) => {
    const { image, paragraph } = state.schema.nodes
    if (!image || !paragraph) return false
    const { $from } = state.selection
    const picture = image.create({ src, width, height, alt, id: newId() })
    if (dispatch) {
      const emptyBlock = $from.parent.isTextblock && $from.parent.content.size === 0
      if (emptyBlock) dispatch(state.tr.replaceSelectionWith(picture).scrollIntoView())
      else {
        const at = $from.after($from.depth)
        const tr = state.tr.insert(at, paragraph.create({ id: newId() }, picture))
        dispatch(tr.setSelection(NodeSelection.create(tr.doc, at + 1)).scrollIntoView())
      }
    }
    return true
  }
}

export function setImageWrap(wrap: WrapMode): Command {
  return (state, dispatch) => {
    const found = selectedImage(state)
    const node = found ? state.doc.nodeAt(found.pos) : null
    if (!found || !node) return false
    if (dispatch) {
      const tr = state.tr.setNodeMarkup(found.pos, undefined, { ...node.attrs, wrap })
      dispatch(tr.setSelection(NodeSelection.create(tr.doc, found.pos)))
    }
    return true
  }
}
