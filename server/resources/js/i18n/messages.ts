import { enApps } from './en/apps'
import { enCore } from './en/core'
import { enFiles } from './en/files'
import { enIdentity } from './en/identity'
import { enOffice } from './en/office'
import { deApps } from './de/apps'
import { deCore } from './de/core'
import { deFiles } from './de/files'
import { deIdentity } from './de/identity'
import { deOffice } from './de/office'

export const en = { ...enCore, ...enFiles, ...enApps, ...enIdentity, ...enOffice }
export type MessageKey = keyof typeof en
export const de: Record<MessageKey, string> = { ...deCore, ...deFiles, ...deApps, ...deIdentity, ...deOffice }

export type PluralKey = {
  [K in MessageKey]: K extends `${infer Base}.other` ? (`${Base}.one` extends MessageKey ? Base : never) : never
}[MessageKey]
