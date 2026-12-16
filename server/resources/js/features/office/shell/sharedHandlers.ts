import type { CommandHandlers } from '../commands/types'
import type { SessionActions } from '../session'

export function sharedHandlers(actions: SessionActions): CommandHandlers {
  return { share: actions.share, move: actions.move, history: actions.showHistory }
}
