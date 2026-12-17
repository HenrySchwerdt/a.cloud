import { ClipboardPasteIcon, CopyIcon, CopyPlusIcon, Redo2Icon, ScissorsIcon, Trash2Icon, Undo2Icon, type LucideIcon } from 'lucide-react'

export const ICONS: Readonly<Record<string, LucideIcon>> = {
  'edit.undo': Undo2Icon,
  'edit.redo': Redo2Icon,
  'edit.cut': ScissorsIcon,
  'edit.copy': CopyIcon,
  'edit.paste': ClipboardPasteIcon,
  'edit.duplicate': CopyPlusIcon,
  'edit.delete': Trash2Icon,
}
