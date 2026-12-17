import { useRef } from 'react'
import { IconButton } from './Button'
import type { LucideIcon } from './Icon'
import { Menu, type MenuEntry } from './Menu'

type Props = { icon: LucideIcon; label: string; uploadLabel: string; extra: MenuEntry[]; disabled?: boolean; onPick: (file: File) => void }

export function FileMenuButton({ icon, label, uploadLabel, extra, disabled, onPick }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const entries: MenuEntry[] = [{ id: 'upload', label: uploadLabel, onSelect: () => input.current?.click() }, ...extra]
  return (
    <>
      <input
        ref={input}
        type="file"
        hidden
        tabIndex={-1}
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ''
          if (file) onPick(file)
        }}
      />
      <Menu align="start" side="top" trigger={<IconButton small icon={icon} label={label} disabled={disabled} />} entries={entries} />
    </>
  )
}
