import type { SlidesState } from './engine/state'
import { shapeOf, slideOf } from './model'
import { shapesHave } from './ops/shapeOps'

export function slideToggles(state: SlidesState): ReadonlySet<string> {
  const on = new Set<string>()
  if (state.grid) on.add('snapGrid')
  for (const key of ['bold', 'italic', 'underline'] as const) {
    const active = state.editor ? state.editor.state(key) : shapesHave(state.model, state.currentId, state.selection, key)
    if (active) on.add(key)
  }
  const shape = shapeOf(slideOf(state.model, state.currentId), state.selection[0] ?? '')
  const align = shape?.kind === 'text' ? shape.text.paragraphs[0]?.align : undefined
  if (align === 'center') on.add('alignCenter')
  else if (align === 'right') on.add('alignRight')
  else if (shape?.kind === 'text') on.add('alignLeft')
  return on
}
