import { useState } from 'react'
import type { Queries } from '../editor/model/formatState'
import { FormatStore } from '../editor/model/formatState'
import type { EngineSession } from '../editor/engine/session'
import { InputController } from '../editor/input/inputController'
import { PointerController } from '../editor/input/pointerController'
import { TilePainter } from '../editor/viewport/TilePainter'

export type EditorControllers = { format: FormatStore; input: InputController; pointer: PointerController; painter: TilePainter }

export function useEditorControllers(session: EngineSession, queries: Queries, readOnly: boolean, apple: boolean): EditorControllers {
  const [controllers] = useState(() => ({
    format: new FormatStore(session, queries),
    input: new InputController(session, { readOnly: () => readOnly, apple }),
    pointer: new PointerController(session),
    painter: new TilePainter(session),
  }))
  return controllers
}
