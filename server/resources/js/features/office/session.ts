import { SaveController } from './port/SaveController'
import type { OfficePort } from './port/types'
import { later } from '@/ui/timers'
import type { OfficeFileInfo, OfficeUser } from './shell/types'

export type SessionActions = {
  rename?: (name: string) => void
  toggleStar: () => void
  move?: () => void
  share: () => void
  copyLink: () => void
  showHistory?: () => void
  saveCopy: (name: string, model: unknown) => Promise<string>
  reload: () => void
}

export type OfficeSession<Model, Change> = {
  file: OfficeFileInfo
  user: OfficeUser
  readOnly: boolean
  port: OfficePort<Model, Change>
  controller: SaveController<Model, Change>
  actions: SessionActions
  model: () => Promise<Model>
  mediaUrl: (part: string) => string
}

export type SessionInput<Model, Change> = {
  file: OfficeFileInfo
  user: OfficeUser
  readOnly: boolean
  revision: string
  checkpointSeconds: number
  port: OfficePort<Model, Change>
  actions: SessionActions
  mediaUrl: (part: string) => string
}

export function createSession<Model, Change>(input: SessionInput<Model, Change>, merge: (earlier: Change, later: Change) => Change): OfficeSession<Model, Change> {
  const controller = new SaveController<Model, Change>({
    port: input.port,
    revision: input.revision,
    checkpointSeconds: input.checkpointSeconds,
    merge,
    scheduler: { later, now: () => Date.now() },
  })
  let pending: Promise<Model> | null = null
  const model = () => (pending ??= input.port.loadModel())
  return { file: input.file, user: input.user, readOnly: input.readOnly, port: input.port, controller, actions: input.actions, model, mediaUrl: input.mediaUrl }
}
