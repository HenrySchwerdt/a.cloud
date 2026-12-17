import { printPage } from '@/ui/hooks/saveText'
import type { CommandHandlers } from '../commands/types'
import type { SessionActions } from '../session'

export function sharedHandlers(actions: SessionActions): CommandHandlers {
  return {
    share: actions.share,
    print: printPage,
    shortcuts: () => undefined,
    ...(actions.move ? { move: actions.move } : {}),
    ...(actions.showHistory ? { history: actions.showHistory } : {}),
    ...(actions.download ? { download: actions.download } : {}),
  }
}
