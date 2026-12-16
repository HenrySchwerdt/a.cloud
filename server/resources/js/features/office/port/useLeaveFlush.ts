import { useDocumentListener, useWindowListener } from '@/ui/hooks/useDocumentListener'
import type { SaveController } from './SaveController'

export function useLeaveFlush<Model, Change>(controller: SaveController<Model, Change>): void {
  useWindowListener('pagehide', () => controller.flush())
  useDocumentListener('visibilitychange', (event) => {
    if (event.target instanceof Document && event.target.visibilityState === 'hidden') controller.flush()
  })
  useWindowListener('beforeunload', (event) => {
    const status = controller.getStatus().kind
    if (status === 'saved') return
    controller.flush()
    event.preventDefault()
  })
}
