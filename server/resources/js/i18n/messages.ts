import { de } from './de/all'
import { en } from './en/all'

export { de, en }
export type MessageKey = keyof typeof en
export type PluralKey = {
  [K in MessageKey]: K extends `${infer Base}.other` ? (`${Base}.one` extends MessageKey ? Base : never) : never
}[MessageKey]
