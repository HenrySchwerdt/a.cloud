import type { Translator } from '@/i18n'
import type { MenuEntry } from '@/ui/Menu'
import type { ActionId } from './entryActions'

const LABELS: Record<ActionId, Parameters<Translator>[0]> = {
  open: 'files.action.open',
  download: 'files.action.download',
  share: 'files.action.share',
  star: 'files.action.star',
  unstar: 'files.action.unstar',
  rename: 'files.action.rename',
  move: 'files.action.move',
  copy: 'files.action.copy',
  details: 'files.action.details',
  trash: 'files.action.trash',
  restore: 'files.action.restore',
  purge: 'files.action.purge',
}

const ICONS = {
  open: 'open_in_new',
  download: 'download',
  share: 'person_add',
  star: 'star',
  unstar: 'star',
  rename: 'drive_file_rename',
  move: 'drive_file_move',
  copy: 'content_copy',
  details: 'info',
  trash: 'delete',
  restore: 'restore_from_trash',
  purge: 'delete_forever',
} as const

const SHORTCUTS: Partial<Record<ActionId, string>> = { rename: 'F2', trash: 'Del', details: 'I' }

const GROUPS: readonly (readonly ActionId[])[] = [
  ['open', 'download', 'share'],
  ['star', 'unstar', 'rename', 'move', 'copy'],
  ['details'],
  ['trash', 'restore', 'purge'],
]

export function actionLabel(t: Translator, action: ActionId): string {
  return t(LABELS[action])
}

export function actionIcon(action: ActionId) {
  return ICONS[action]
}

export function buildMenu(actions: readonly ActionId[], t: Translator, run: (action: ActionId) => void): MenuEntry[] {
  const entries: MenuEntry[] = []
  GROUPS.forEach((group, index) => {
    const items = group.filter((action) => actions.includes(action))
    if (items.length === 0) return
    if (entries.length > 0) entries.push({ kind: 'separator', id: `sep-${index}` })
    for (const action of items) {
      entries.push({
        id: action,
        label: actionLabel(t, action),
        icon: ICONS[action],
        shortcut: SHORTCUTS[action],
        danger: action === 'purge',
        onSelect: () => run(action),
      })
    }
  })
  return entries
}
