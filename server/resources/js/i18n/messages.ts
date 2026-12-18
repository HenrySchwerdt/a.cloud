import { enAccount } from './en/account'
import { enAdmin } from './en/admin'
import { enApps } from './en/apps'
import { enCore } from './en/core'
import { enEditor } from './en/editor'
import { enFiles } from './en/files'
import { enIdentity } from './en/identity'
import { enOffice } from './en/office'
import { enRichtext } from './en/richtext'
import { enWiki } from './en/wiki'
import { enConnect } from './en/connect'
import { enShell } from './en/shell'
import { enSheets } from './en/sheets'
import { deAccount } from './de/account'
import { deAdmin } from './de/admin'
import { deApps } from './de/apps'
import { deCore } from './de/core'
import { deEditor } from './de/editor'
import { deFiles } from './de/files'
import { deIdentity } from './de/identity'
import { deOffice } from './de/office'
import { deRichtext } from './de/richtext'
import { deWiki } from './de/wiki'
import { deConnect } from './de/connect'
import { deShell } from './de/shell'
import { deSheets } from './de/sheets'

export const en = { ...enCore, ...enFiles, ...enApps, ...enIdentity, ...enOffice, ...enSheets, ...enRichtext, ...enWiki, ...enShell, ...enConnect, ...enAdmin, ...enAccount, ...enEditor }
export type MessageKey = keyof typeof en
export const de: Record<MessageKey, string> = { ...deCore, ...deFiles, ...deApps, ...deIdentity, ...deOffice, ...deSheets, ...deRichtext, ...deWiki, ...deShell, ...deConnect, ...deAdmin, ...deAccount, ...deEditor }

export type PluralKey = {
  [K in MessageKey]: K extends `${infer Base}.other` ? (`${Base}.one` extends MessageKey ? Base : never) : never
}[MessageKey]
