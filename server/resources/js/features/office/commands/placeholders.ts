import type { CommandHandlers } from './types'

const nothing = () => undefined

export function pending(...ids: string[]): CommandHandlers {
  return Object.fromEntries(ids.map((id) => [id, nothing]))
}
