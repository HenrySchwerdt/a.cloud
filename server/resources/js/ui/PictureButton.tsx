import { useRef } from 'react'
import type { LucideIcon } from 'lucide-react'
import { Button } from './Button'

type Props = { label: string; icon?: LucideIcon; accept: string; disabled?: boolean; onPick: (file: File) => void }

export function PictureButton({ label, icon, accept, disabled, onPick }: Props) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <>
      <input
        ref={input}
        type="file"
        accept={accept}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ''
          if (file) onPick(file)
        }}
      />
      <Button icon={icon} disabled={disabled} onClick={() => input.current?.click()}>
        {label}
      </Button>
    </>
  )
}
