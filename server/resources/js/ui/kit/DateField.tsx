import { useReducer } from 'react'
import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import Typography from '@mui/material/Typography'
import { IconButton } from '../Button'
import { TextField } from '../Fields'
import { tokens } from '../theme/tokens'
import { InlineInput } from './InlineInput'
import { Surface } from './Surface'
import { formatDateText, isoOf, parseDateText, ymdOfIso, type DateLocale, type Ymd } from './dateText'

type Props = { compact?: boolean; plain?: boolean; placeholder?: string; locale: DateLocale; label: string; value: string | null; onChange: (iso: string | null) => void; openLabel: string; min?: string; error?: string | null }

type State = { text: string | null; anchor: HTMLElement | null; shown: { year: number; month: number } | null }
const merge = (state: State, change: Partial<State>): State => ({ ...state, ...change })

function daysOf(year: number, month: number): Array<Ymd | null> {
  const first = new Date(Date.UTC(year, month - 1, 1))
  const offset = (first.getUTCDay() + 6) % 7
  const count = new Date(Date.UTC(year, month, 0)).getUTCDate()
  return [...Array.from({ length: offset }, () => null), ...Array.from({ length: count }, (_, index) => ({ year, month, day: index + 1 }))]
}

export function DateField({ compact, plain, placeholder, locale, label, value, onChange, openLabel, min, error }: Props) {
  const [state, patch] = useReducer(merge, { text: null, anchor: null, shown: null })
  const current = value ? ymdOfIso(value) : null
  const pretty = current ? new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(Date.UTC(current.year, current.month - 1, current.day)) : ''
  const text = state.text ?? (current ? (compact || plain ? pretty : formatDateText(current, locale)) : '')
  const shown = state.shown ?? (current ? { year: current.year, month: current.month } : { year: new Date().getFullYear(), month: new Date().getMonth() + 1 })
  const names = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(Date.UTC(shown.year, shown.month - 1, 1))
  const weekdays = Array.from({ length: 7 }, (_, index) => new Intl.DateTimeFormat(locale, { weekday: 'narrow', timeZone: 'UTC' }).format(Date.UTC(2026, 11, 14 + index)))
  const step = (delta: number) => {
    const date = new Date(Date.UTC(shown.year, shown.month - 1 + delta, 1))
    patch({ shown: { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1 } })
  }
  const commit = (raw: string) => {
    const parsed = parseDateText(raw, locale)
    patch({ text: null })
    if (parsed) onChange(isoOf(parsed))
    else if (raw.trim() === '') onChange(null)
  }
  return (
    <>
      {plain ? (
        <InlineInput
          variant="plain"
          width="100%"
          label={label}
          placeholder={placeholder}
          value={text}
          onChange={(event) => patch({ text: event.target.value })}
          onBlur={(event) => (event.target instanceof HTMLInputElement ? commit(event.target.value) : undefined)}
          onKeyDown={(event) => (event.key === 'Enter' && event.target instanceof HTMLInputElement ? commit(event.target.value) : undefined)}
          onClick={(event) => patch({ anchor: event.currentTarget })}
        />
      ) : <TextField
        filled
        label={label}
        value={text}
        error={error}
        onChange={(event) => patch({ text: event.target.value })}
        onBlur={(event) => commit(event.target.value)}
        onKeyDown={(event) => (event.key === 'Enter' ? commit(event.currentTarget.value) : undefined)}
        onClick={compact ? (event) => patch({ anchor: event.currentTarget }) : undefined}
        trailing={compact ? undefined : <IconButton small icon="calendar_month" label={openLabel} onClick={(event) => patch({ anchor: event.currentTarget })} />}
      />}
      <Surface open={state.anchor !== null} anchor={state.anchor} onClose={() => patch({ anchor: null })} label={label} padding={12}>
        <Box sx={{ width: 252 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
            <Typography variant="body1" sx={{ flex: 1, fontWeight: 500 }}>
              {names}
            </Typography>
            <IconButton small icon="chevron_left" label="‹" onClick={() => step(-1)} />
            <IconButton small icon="chevron_right" label="›" onClick={() => step(1)} />
          </Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', rowGap: '2px', textAlign: 'center' }}>
            {weekdays.map((name, index) => (
              <Typography key={index} variant="body2" color="text.secondary">
                {name}
              </Typography>
            ))}
            {daysOf(shown.year, shown.month).map((day, index) =>
              day === null ? (
                <span key={`e${index}`} />
              ) : (
                <ButtonBase
                  key={day.day}
                  disabled={min !== undefined && isoOf(day) < min}
                  onClick={() => {
                    onChange(isoOf(day))
                    patch({ anchor: null, text: null })
                  }}
                  aria-label={formatDateText(day, locale)}
                  aria-pressed={current !== null && isoOf(current) === isoOf(day)}
                  sx={{ width: 32, height: 32, mx: 'auto', borderRadius: `${tokens.radius.control}px`, fontSize: 13, bgcolor: current && isoOf(current) === isoOf(day) ? 'primary.main' : 'transparent', color: current && isoOf(current) === isoOf(day) ? 'primary.contrastText' : 'text.primary', '&:hover': { bgcolor: current && isoOf(current) === isoOf(day) ? 'primary.main' : 'action.hover' }, '&.Mui-disabled': { opacity: 0.38 } }}
                >
                  {day.day}
                </ButtonBase>
              ),
            )}
          </Box>
        </Box>
      </Surface>
    </>
  )
}
