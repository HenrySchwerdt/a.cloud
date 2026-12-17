import type { EngineSession } from '../engine/session'

export function runCommand(session: EngineSession, id: string, params: unknown = {}): boolean {
  if (id === 'edit.undo') {
    session.undo()
    return true
  }
  if (id === 'edit.redo') {
    session.redo()
    return true
  }
  return session.run(id, params)
}
