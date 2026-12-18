import { useState } from 'react'
import { SmileIcon } from 'lucide-react'
import { Button } from '@/ui/Button'
import { Popover } from '@/ui/Popover'
import { RoundButton } from '@/ui/kit'
import { CALL_REACTIONS } from '@/ui/hooks/liveSnapshot'

type Props = {
  label: string
  disabled?: boolean
  onPick: (emoji: string) => void
}

export function ReactionButton({ label, disabled = false, onPick }: Props) {
  const [open, setOpen] = useState(false)
  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      side="top"
      align="center"
      label={label}
      className="rounded-full p-1"
      trigger={<RoundButton icon={SmileIcon} tone={open ? 'active' : 'neutral'} label={label} pressed={open} disabled={disabled} />}
    >
      <div className="flex items-center gap-0.5" role="group" aria-label={label}>
        {CALL_REACTIONS.map((emoji) => (
          <Button
            key={emoji}
            variant="text"
            compact
            aria-label={emoji}
            className="size-9 rounded-full p-0 text-lg"
            onClick={() => {
              onPick(emoji)
              setOpen(false)
            }}
          >
            {emoji}
          </Button>
        ))}
      </div>
    </Popover>
  )
}
