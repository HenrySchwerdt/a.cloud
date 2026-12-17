import { useRef } from 'react'
import { Avatar } from './Avatar'
import { Button } from './Button'

type Props = { name: string; src: string | null; changeLabel: string; removeLabel: string; disabled?: boolean; onPick: (file: File) => void; onRemove: () => void }

export function AvatarPicker({ name, src, changeLabel, removeLabel, disabled, onPick, onRemove }: Props) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <div data-slot="avatar-picker" className="flex items-center gap-3">
      <Avatar name={name} src={src} size={48} />
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        tabIndex={-1}
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ''
          if (file) onPick(file)
        }}
      />
      {disabled ? null : (
        <div className="flex gap-1">
          <Button variant="outlined" compact onClick={() => input.current?.click()}>
            {changeLabel}
          </Button>
          {src ? (
            <Button variant="text" compact onClick={onRemove}>
              {removeLabel}
            </Button>
          ) : null}
        </div>
      )}
    </div>
  )
}
