import { useSyncExternalStore } from 'react'
import type { SaveController } from './SaveController'
import type { SaveStatus } from './types'

export function useSaveStatus<Model, Change>(controller: SaveController<Model, Change>): SaveStatus {
  return useSyncExternalStore(controller.subscribe, controller.getStatus, controller.getStatus)
}
