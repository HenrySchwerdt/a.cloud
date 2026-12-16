import type { ContactSummary } from '@/types/api'
import type { MenuEntry } from '@/ui/Menu'
import type { ContactsTranslator } from '../messages'
import { labelState, type Selection } from '../model/selection'
import { ContactsIcon } from './ContactsIcon'

export function rowMenu(args: { t: ContactsTranslator; entry: ContactSummary; name: string; canWrite: boolean; onEdit: (entry: ContactSummary) => void; onExport: (entry: ContactSummary) => void; onDelete: (entry: ContactSummary) => void }): MenuEntry[] {
  const { t, entry, canWrite, onEdit, onExport, onDelete } = args
  const icon = (name: 'edit' | 'download' | 'delete') => <ContactsIcon name={name} size={20} />
  const exportEntry: MenuEntry = { id: 'export', label: t('con.export.one'), icon: icon('download'), onSelect: () => onExport(entry) }
  if (!canWrite) return [exportEntry]
  return [
    { id: 'edit', label: t('con.edit'), icon: icon('edit'), onSelect: () => onEdit(entry) },
    exportEntry,
    { kind: 'separator', id: 'sep' },
    { id: 'delete', label: t('con.delete'), icon: icon('delete'), danger: true, onSelect: () => onDelete(entry) },
  ]
}

type LabelArgs = { t: ContactsTranslator; selection: Selection; known: readonly string[]; onToggle: (name: string, on: boolean) => void; onNew: () => void }

export function selectionLabelEntries({ t, selection, known, onToggle, onNew }: LabelArgs): MenuEntry[] {
  return [
    { kind: 'heading', id: 'heading', label: t('con.label.applyTo') },
    ...known.map((name): MenuEntry => ({ id: `label:${name}`, label: name, checked: labelState(selection, name) === true, onSelect: () => onToggle(name, labelState(selection, name) !== true) })),
    { kind: 'separator', id: 'sep' },
    { id: 'new', label: t('con.label.new'), icon: <ContactsIcon name="add" size={20} />, onSelect: onNew },
  ]
}
