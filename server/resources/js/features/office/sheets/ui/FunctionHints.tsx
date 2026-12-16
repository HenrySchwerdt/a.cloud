import Box from '@mui/material/Box'
import Paper from '@mui/material/Paper'
import Popper from '@mui/material/Popper'
import { InputSuggestions } from '@/ui/kit'
import { useT } from '@/i18n'
import { argsIn, descIn, separator } from '../engine/catalog'
import { suggest, signatureAt } from '../engine/suggest'
import { takeSuggestion } from '../engine/editing'
import type { SheetStore } from '../engine/SheetStore'
import { useSheet } from './useSheet'

type Props = { store: SheetStore; anchor: HTMLElement | null; source: 'cell' | 'bar' }

export function FunctionHints({ store, anchor, source }: Props) {
  const t = useT()
  const edit = useSheet(store, (state) => state.edit)
  const locale = useSheet(store, (state) => state.locale)
  if (!edit || edit.source !== source || !anchor || !edit.text.startsWith('=')) return null
  const result = edit.suggestOff || edit.selStart !== edit.selEnd ? null : suggest(edit.text, edit.selStart, locale)
  const signature = result ? null : signatureAt(edit.text, edit.selStart)
  const options = result?.items.map((item) => ({
    id: item.info.en,
    label: (
      <Box sx={{ display: 'flex', flexDirection: 'column', minWidth: 260 }}>
        <Box component="span" sx={{ fontWeight: 500 }}>{item.name}</Box>
        {descIn(item.info, locale) && <Box component="span" sx={{ fontSize: 12, color: 'text.secondary' }}>{descIn(item.info, locale)}</Box>}
      </Box>
    ),
  })) ?? []
  return (
    <>
      <InputSuggestions anchor={result ? anchor : null} label={t('sheets.hint.functions')} options={options} active={edit.suggestIndex} id="sheet-functions" onPick={(index) => takeSuggestion(store, index)} />
      {signature && (
        <Popper open anchorEl={anchor} placement="bottom-start" sx={{ zIndex: 'modal', pointerEvents: 'none' }}>
          <Paper elevation={3} sx={{ mt: 0.5, px: 1.5, py: 1, borderRadius: '8px', maxWidth: 480 }}>
            <Box sx={{ fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 13 }}>
              <b>{locale === 'de' ? signature.info.de : signature.info.en}</b>
              {'('}
              {argsIn(signature.info, locale).map((name, index) => (
                <Box key={name + index} component="span" sx={{ fontWeight: index === signature.argument ? 700 : 400, color: index === signature.argument ? 'primary.main' : 'text.secondary' }}>
                  {index > 0 ? separator(locale) : ''}{name}
                </Box>
              ))}
              {')'}
            </Box>
            {descIn(signature.info, locale) && <Box sx={{ fontSize: 12, color: 'text.secondary', mt: 0.5 }}>{descIn(signature.info, locale)}</Box>}
          </Paper>
        </Popper>
      )}
    </>
  )
}
