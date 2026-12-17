import { useRef } from 'react'
import { Button } from './Button'
import type { LucideIcon } from './Icon'

type Props = { icon: LucideIcon; label: string; accept: string; onText: (text: string) => void }

export function TextFileButton({ icon, label, accept, onText }: Props) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <>
      <input
        ref={input}
        type="file"
        hidden
        tabIndex={-1}
        accept={accept}
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ''
          if (file) void file.text().then(onText)
        }}
      />
      <Button variant="outlined" icon={icon} onClick={() => input.current?.click()}>
        {label}
      </Button>
    </>
  )
}
