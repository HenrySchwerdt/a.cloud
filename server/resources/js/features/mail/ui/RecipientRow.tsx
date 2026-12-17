import { useReducer, useState, type KeyboardEvent, type ReactNode } from 'react'
import type { MailSuggestion } from '@/types/api'
import { useDebouncedCallback } from '@/ui/hooks/useDebouncedCallback'
import { InlineInput } from '@/ui/kit'
import { InputSuggestions } from '@/ui/kit/InputSuggestions'
import { mailApi } from '../data/mailApi'
import { personText } from '../model/compose'
import { useMailT } from '../messages'

type Props = { label: string; value: string; onChange: (value: string) => void; trailing?: ReactNode }

type State = { items: MailSuggestion[]; active: number }

const MIN_CHARS = 2
const LOOKUP_MS = 200

function lastToken(text: string): string {
  return text.split(/[,;]/).pop()?.trim() ?? ''
}

function withPicked(text: string, item: MailSuggestion): string {
  const cut = Math.max(text.lastIndexOf(','), text.lastIndexOf(';'))
  const head = cut === -1 ? '' : `${text.slice(0, cut + 1)} `
  return `${head}${personText({ name: item.name, address: item.address })}, `
}

export function RecipientRow({ label, value, onChange, trailing }: Props) {
  const t = useMailT()
  const [box, setBox] = useState<HTMLElement | null>(null)
  const [state, set] = useReducer((current: State, next: Partial<State>) => ({ ...current, ...next }), { items: [], active: 0 })
  const lookup = useDebouncedCallback(async (query: string) => {
    try {
      set({ items: await mailApi.suggest(query), active: 0 })
    } catch {
      set({ items: [] })
    }
  }, LOOKUP_MS)
  const change = (text: string) => {
    onChange(text)
    const query = lastToken(text)
    if (query.length < MIN_CHARS) set({ items: [] })
    else lookup(query)
  }
  const pick = (index: number) => {
    const item = state.items[index]
    if (!item) return
    onChange(withPicked(value, item))
    set({ items: [] })
  }
  const onKey = (event: KeyboardEvent) => {
    if (state.items.length === 0) return
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const step = event.key === 'ArrowDown' ? 1 : -1
      set({ active: (state.active + step + state.items.length) % state.items.length })
    } else if (event.key === 'Enter' || event.key === 'Tab') {
      event.preventDefault()
      pick(state.active)
    } else if (event.key === 'Escape') {
      event.stopPropagation()
      set({ items: [] })
    }
  }
  return (
    <div ref={setBox} className="border-b border-border">
      <InlineInput
        variant="plain"
        label={label}
        value={value}
        onChange={(event) => change(event.target.value)}
        onKeyDown={onKey}
        startIcon={<span className="w-12 shrink-0 -translate-y-1 text-base text-subtle">{label}</span>}
        endAdornment={trailing}
      />
      <InputSuggestions
        anchor={state.items.length > 0 ? box : null}
        label={t('mail.suggestions')}
        id={`recipients-${label}`}
        active={state.active}
        onPick={pick}
        options={state.items.map((item) => ({
          id: item.address,
          label: (
            <span className="flex min-w-0 items-baseline gap-2">
              <span className="truncate">{item.name || item.address}</span>
              {item.name ? <span className="truncate text-xs text-subtle">{item.address}</span> : null}
            </span>
          ),
        }))}
      />
    </div>
  )
}
