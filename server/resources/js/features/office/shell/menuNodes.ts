import type { MessageKey } from '@/i18n'
import type { MenuNode } from './types'

export const cmd = (id: string): MenuNode => ({ kind: 'command', id })
export const SEP: MenuNode = { kind: 'separator' }
export const sub = (label: MessageKey, ...entries: MenuNode[]): MenuNode => ({ kind: 'submenu', label, entries })
export const cmds = (...ids: string[]): MenuNode[] => ids.map(cmd)
