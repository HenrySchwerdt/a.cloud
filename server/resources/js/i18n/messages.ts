import { enApps } from './en/apps'
import { enCore } from './en/core'
import { enFiles } from './en/files'
import { enIdentity } from './en/identity'
import { enOffice } from './en/office'
import { enSheets } from './en/sheets'
import { deApps } from './de/apps'
import { deCore } from './de/core'
import { deFiles } from './de/files'
import { deIdentity } from './de/identity'
import { deOffice } from './de/office'
import { deSheets } from './de/sheets'

export const en = { ...enCore, ...enFiles, ...enApps, ...enIdentity, ...enOffice, ...enSheets }
export type MessageKey = keyof typeof en
export const de: Record<MessageKey, string> = { ...deCore, ...deFiles, ...deApps, ...deIdentity, ...deOffice, ...deSheets }

export type PluralKey = {
  [K in MessageKey]: K extends `${infer Base}.other` ? (`${Base}.one` extends MessageKey ? Base : never) : never
}[MessageKey]
