import { useState } from 'react'
import { useT } from '@/i18n'
import type { MessageKey } from '@/i18n'
import { ToolbarButton } from '@/ui/kit'
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from '@/ui/shadcn/command'
import { Popover, PopoverContent, PopoverTrigger } from '@/ui/shadcn/popover'
import { FUNCTIONS } from './functions'

type Props = { disabled: boolean; onPick: (name: string) => void }

export function FunctionPicker({ disabled, onPick }: Props) {
  const t = useT()
  const [open, setOpen] = useState(false)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <ToolbarButton label={t('office.grid.insertFunction')} text="fx" disabled={disabled} className="font-mono italic" data-testid="function-picker" />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 p-0">
        <Command>
          <CommandInput placeholder={t('office.grid.findFunction')} />
          <CommandList>
            <CommandEmpty>{t('office.grid.noFunction')}</CommandEmpty>
            {FUNCTIONS.map((name) => (
              <CommandItem
                key={name}
                value={`${name} ${t(`office.grid.fn.${name}` satisfies MessageKey)}`}
                onSelect={() => {
                  setOpen(false)
                  onPick(name)
                }}
              >
                <span className="w-24 shrink-0 font-mono text-sm">{name}</span>
                <span className="truncate text-muted-foreground">{t(`office.grid.fn.${name}` satisfies MessageKey)}</span>
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
