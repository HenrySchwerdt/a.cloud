import { useState } from 'react'
import { Button, IconButton } from '@/ui/Button'
import { Dialog } from '@/ui/Dialog'
import { TextField } from '@/ui/Fields'
import { Select } from '@/ui/kit'
import { useT, type MessageKey } from '@/i18n'
import { parseRangeRef, rangeLabel } from '../engine/addr'
import { PRESETS, addRule, removeRule } from '../engine/conditional'
import { lastRange } from '../engine/selection'
import type { SheetStore } from '../engine/SheetStore'
import { useSheet } from './useSheet'
import { Trash2Icon } from 'lucide-react'

const KINDS = ['greaterThan', 'lessThan', 'equal', 'between', 'containsText', 'duplicateValues'] as const
const LABELS: Readonly<Record<string, MessageKey>> = { greaterThan: 'sheets.cf.greaterThan', lessThan: 'sheets.cf.lessThan', equal: 'sheets.cf.equal', between: 'sheets.cf.between', containsText: 'sheets.cf.containsText', duplicateValues: 'sheets.cf.duplicateValues', red: 'sheets.cf.red', yellow: 'sheets.cf.yellow', green: 'sheets.cf.green', blue: 'sheets.cf.blue' }
type Kind = (typeof KINDS)[number]
type Form = { range: string | null; kind: Kind; a: string; b: string; preset: string }
const EMPTY: Form = { range: null, kind: 'greaterThan', a: '', b: '', preset: 'red' }

export function ConditionalDialog({ store }: { store: SheetStore }) {
  const t = useT()
  const [form, setForm] = useState<Form>(EMPTY)
  const formats = useSheet(store, (state) => state.data.get(state.activeId)?.conditionalFormats ?? [])
  const selection = useSheet(store, (state) => state.selection)
  const range = form.range ?? rangeLabel(lastRange(selection))
  const valid = parseRangeRef(range.split(/\s+/)[0] ?? '') !== null && (form.kind === 'duplicateValues' || form.a.trim() !== '') && (form.kind !== 'between' || form.b.trim() !== '')
  const close = () => { store.set({ panel: null }); store.focusGrid() }
  const submit = () => {
    const style = PRESETS.find((preset) => preset.id === form.preset)?.style ?? {}
    const rule = form.kind === 'duplicateValues' ? { kind: form.kind, style }
      : form.kind === 'containsText' ? { kind: form.kind, text: form.a, style }
        : { kind: 'cellIs', operator: form.kind, formulas: form.kind === 'between' ? [form.a, form.b] : [form.a], style }
    addRule(store, range.trim(), rule)
    setForm({ ...EMPTY, kind: form.kind, preset: form.preset })
  }
  const label = (id: string) => t(LABELS[id] ?? 'sheets.cf.equal')
  const describe = (kind: string, operator: string | undefined) => label(kind === 'cellIs' ? operator ?? 'equal' : kind)
  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : close())} title={t('sheets.cf.title')} width={520} actions={<Button variant="filled" onClick={close}>{t('sheets.cf.done')}</Button>}>
      <div className="flex flex-col gap-4">
        <section aria-label={t('sheets.cf.rules')} className="flex flex-col">
          {formats.length === 0 && <p className="text-sm text-muted-foreground">{t('sheets.cf.none')}</p>}
          {formats.map((format, formatIndex) => format.rules.map((rule, ruleIndex) => (
            <div key={`${formatIndex}:${ruleIndex}`} className="flex h-row items-center gap-2 border-b border-border text-sm">
              <span className="w-24 truncate font-medium">{format.range}</span>
              <span className="min-w-0 flex-1 truncate">{describe(rule.kind, rule.operator)} {rule.text ?? (rule.formulas ?? []).join(' – ')}</span>
              <span className="rounded-sm border border-border px-2 text-sm" style={{ backgroundColor: rule.style.fill, color: rule.style.color }}>{t('sheets.cf.sample')}</span>
              <IconButton icon={Trash2Icon} label={t('sheets.cf.remove')} small onClick={() => removeRule(store, formatIndex, ruleIndex)} />
            </div>
          )))}
        </section>
        <section aria-label={t('sheets.cf.add')} className="flex flex-col gap-3">
          <TextField label={t('sheets.cf.range')} value={range} onChange={(event) => setForm({ ...form, range: event.target.value })} error={parseRangeRef(range.split(/\s+/)[0] ?? '') ? undefined : t('sheets.cf.rangeInvalid')} />
          <Select label={t('sheets.cf.kind')} value={form.kind} field options={KINDS.map((kind) => ({ value: kind, label: label(kind) }))} onChange={(kind) => setForm({ ...form, kind })} />
          {form.kind !== 'duplicateValues' && <TextField label={t(form.kind === 'containsText' ? 'sheets.cf.text' : 'sheets.cf.value')} value={form.a} onChange={(event) => setForm({ ...form, a: event.target.value })} />}
          {form.kind === 'between' && <TextField label={t('sheets.cf.valueTo')} value={form.b} onChange={(event) => setForm({ ...form, b: event.target.value })} />}
          <Select label={t('sheets.cf.style')} value={form.preset} field options={PRESETS.map((preset) => ({ value: preset.id, label: label(preset.id) }))} onChange={(preset) => setForm({ ...form, preset })} />
          <div className="flex justify-end"><Button variant="filled" disabled={!valid} onClick={submit}>{t('sheets.cf.add')}</Button></div>
        </section>
      </div>
    </Dialog>
  )
}
