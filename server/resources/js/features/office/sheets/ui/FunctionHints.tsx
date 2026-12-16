import { FloatingHint } from '@/ui/FloatingHint'
import { cn } from '@/ui/shadcn/utils'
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
      <span className="flex min-w-64 flex-col">
        <span className="font-medium">{item.name}</span>
        {descIn(item.info, locale) && <span className="text-xs text-muted-foreground">{descIn(item.info, locale)}</span>}
      </span>
    ),
  })) ?? []
  return (
    <>
      <InputSuggestions anchor={result ? anchor : null} label={t('sheets.hint.functions')} options={options} active={edit.suggestIndex} id="sheet-functions" onPick={(index) => takeSuggestion(store, index)} />
      {signature && (
        <FloatingHint anchor={anchor} label={t('sheets.hint.functions')}>
          <div className="font-mono text-sm">
            <b>{locale === 'de' ? signature.info.de : signature.info.en}</b>
            {'('}
            {argsIn(signature.info, locale).map((name, index) => (
              <span key={name + index} className={cn(index === signature.argument ? 'font-bold text-primary' : 'text-muted-foreground')}>
                {index > 0 ? separator(locale) : ''}{name}
              </span>
            ))}
            {')'}
          </div>
          {descIn(signature.info, locale) && <div className="mt-1 text-xs text-muted-foreground">{descIn(signature.info, locale)}</div>}
        </FloatingHint>
      )}
    </>
  )
}
