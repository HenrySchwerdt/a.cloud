import { AlignCenterIcon, AlignLeftIcon, AlignRightIcon, BoldIcon, ClipboardPasteIcon, CopyIcon, ItalicIcon, MergeIcon, PercentIcon, Redo2Icon, ScissorsIcon, StrikethroughIcon, Undo2Icon, UnderlineIcon, WrapTextIcon, type LucideIcon } from 'lucide-react'

export const ICONS: Readonly<Record<string, LucideIcon>> = {
  'edit.undo': Undo2Icon,
  'edit.redo': Redo2Icon,
  'edit.cut': ScissorsIcon,
  'edit.copy': CopyIcon,
  'edit.paste': ClipboardPasteIcon,
  'home.bold': BoldIcon,
  'home.italic': ItalicIcon,
  'home.underline': UnderlineIcon,
  'home.strikethrough': StrikethroughIcon,
  'home.alignLeft': AlignLeftIcon,
  'home.alignCenter': AlignCenterIcon,
  'home.alignRight': AlignRightIcon,
  'home.wrapText': WrapTextIcon,
  'home.mergeCenter': MergeIcon,
  'home.percent': PercentIcon,
}
