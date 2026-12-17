import { useState } from 'react'
import { CalendarSearchIcon } from 'lucide-react'
import { Button, IconButton } from '@/ui/Button'
import { TextField } from '@/ui/Fields'
import { Popover, PopoverContent, PopoverTrigger } from '@/ui/shadcn/popover'
import type { ChatTranslator } from './messages'
import { sinceOf } from './model/history'

type Props = { t: ChatTranslator; onJump: (since: number) => void }

export function JumpDate({ t, onJump }: Props) {
  const [open, setOpen] = useState(false)
  const go = (date: string) => {
    const since = sinceOf(date)
    if (since === null) return
    setOpen(false)
    onJump(since)
  }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <IconButton icon={CalendarSearchIcon} label={t('chat.jumpDate')} />
      </PopoverTrigger>
      <PopoverContent align="end" className="w-64">
        <form
          className="flex flex-col gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            go(String(new FormData(event.currentTarget).get('date') ?? ''))
          }}
        >
          <TextField label={t('chat.jumpDateLabel')} name="date" type="date" required />
          <Button type="submit" variant="filled" compact>
            {t('chat.jumpGo')}
          </Button>
        </form>
      </PopoverContent>
    </Popover>
  )
}
