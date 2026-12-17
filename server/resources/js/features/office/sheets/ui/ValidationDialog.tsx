import { useState } from 'react'
import type { DataValidation } from '@/types/api'
import { Button, IconButton } from '@/ui/Button'
import { Dialog } from '@/ui/Dialog'
import { Checkbox, TextField } from '@/ui/Fields'
import { Select } from '@/ui/kit'
import { useT, type MessageKey } from '@/i18n'
import { parseRangeRef, rangeLabel } from '../engine/addr'
import { lastRange } from '../engine/selection'
import type { SheetStore } from '../engine/SheetStore'
import { setValidations } from '../engine/validation'
import { useSheet } from './useSheet'
import { Trash2Icon } from 'lucide-react'

const KINDS = ['list', 'listRange', 'whole', 'decimal', 'textLength'] as const
const OPERATORS = ['between', 'notBetween', 'equal', 'notEqual', 'greaterThan', 'greaterThanOrEqual', 'lessThan', 'lessThanOrEqual'] as const
type Kind = (typeof KINDS)[number]
type Form = { range: string | null; kind: Kind; operator: string; a: string; b: string; allowBlank: boolean; dropdown: boolean; reject: boolean }
const LABELS: Readonly<Record<string, MessageKey>> = {
  list: 'sheets.dv.list', listRange: 'sheets.dv.listRange', whole: 'sheets.dv.whole', decimal: 'sheets.dv.decimal', textLength: 'sheets.dv.textLength',
  between: 'sheets.dv.between', notBetween: 'sheets.dv.notBetween', equal: 'sheets.dv.equal', notEqual: 'sheets.dv.notEqual', greaterThan: 'sheets.dv.greaterThan',
  greaterThanOrEqual: 'sheets.dv.greaterThanOrEqual', lessThan: 'sheets.dv.lessThan', lessThanOrEqual: 'sheets.dv.lessThanOrEqual',
}
const EMPTY: Form = { range: null, kind: 'list', operator: 'between', a: '', b: '', allowBlank: true, dropdown: true, reject: true }
const two = (operator: string) => operator === 'between' || operator === 'notBetween'

export function ValidationDialog({ store }: { store: SheetStore }) {
  const t = useT()
  const [form, setForm] = useState<Form>(EMPTY)
  const rules = useSheet(store, (state) => state.data.get(state.activeId)?.dataValidations ?? [])
  const selection = useSheet(store, (state) => state.selection)
  const range = form.range ?? rangeLabel(lastRange(selection))
  const label = (key: string) => t(LABELS[key] ?? 'sheets.dv.equal')
  const numeric = form.kind === 'whole' || form.kind === 'decimal' || form.kind === 'textLength'
  const valid = parseRangeRef(range.split(/\s+/)[0] ?? '') !== null && form.a.trim() !== '' && (!numeric || !two(form.operator) || form.b.trim() !== '')
  const close = () => { store.set({ panel: null }); store.focusGrid() }
  const submit = () => {
    const base: DataValidation = { range: range.trim(), kind: 'list', formulas: [], allowBlank: form.allowBlank, ...(form.reject ? {} : { errorStyle: 'warning' }) }
    const hidden = form.dropdown ? {} : { dropdown: false }
    const clean: DataValidation = form.kind === 'list' ? { ...base, ...hidden, formulas: [`"${form.a.replace(/"/g, '""')}"`] }
      : form.kind === 'listRange' ? { ...base, ...hidden, formulas: [form.a.trim()] }
        : { ...base, kind: form.kind, operator: form.operator, formulas: two(form.operator) ? [form.a, form.b] : [form.a] }
    setValidations(store, [...rules.filter((rule) => rule.range !== clean.range), clean])
    setForm({ ...EMPTY, kind: form.kind })
  }
  const describe = (kind: string, formulas: readonly string[] | undefined, operator: string | undefined) => `${kind === 'list' ? label('list') : label(kind)}${operator ? ` ${label(operator)}` : ''} ${(formulas ?? []).join(' – ')}`
  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : close())} title={t('sheets.dv.title')} width={520} actions={<Button variant="filled" onClick={close}>{t('sheets.dv.done')}</Button>}>
      <div className="flex flex-col gap-4">
        <section aria-label={t('sheets.dv.title')} className="flex flex-col">
          {rules.length === 0 && <p className="text-sm text-muted-foreground">{t('sheets.dv.none')}</p>}
          {rules.map((rule, index) => (
            <div key={`${rule.range}:${index}`} className="flex h-row items-center gap-2 border-b border-border text-sm">
              <span className="w-24 truncate font-medium">{rule.range}</span>
              <span className="min-w-0 flex-1 truncate">{describe(rule.kind, rule.formulas, rule.operator)}</span>
              <IconButton icon={Trash2Icon} label={t('sheets.dv.remove')} small onClick={() => setValidations(store, rules.filter((_, at) => at !== index))} />
            </div>
          ))}
        </section>
        <section aria-label={t('sheets.dv.add')} className="flex flex-col gap-3">
          <TextField label={t('sheets.dv.range')} value={range} onChange={(event) => setForm({ ...form, range: event.target.value })} error={parseRangeRef(range.split(/\s+/)[0] ?? '') ? undefined : t('sheets.dv.rangeInvalid')} />
          <Select label={t('sheets.dv.criteria')} value={form.kind} field options={KINDS.map((kind) => ({ value: kind, label: label(kind) }))} onChange={(kind) => setForm({ ...form, kind })} />
          {numeric && <Select label={t('sheets.dv.operator')} value={form.operator} field options={OPERATORS.map((operator) => ({ value: operator, label: label(operator) }))} onChange={(operator) => setForm({ ...form, operator })} />}
          <TextField label={form.kind === 'list' ? t('sheets.dv.items') : form.kind === 'listRange' ? t('sheets.dv.source') : t('sheets.dv.value')} value={form.a} onChange={(event) => setForm({ ...form, a: event.target.value })} />
          {numeric && two(form.operator) && <TextField label={t('sheets.dv.valueTo')} value={form.b} onChange={(event) => setForm({ ...form, b: event.target.value })} />}
          <Checkbox label={t('sheets.dv.allowBlank')} checked={form.allowBlank} onChange={(event) => setForm({ ...form, allowBlank: event.target.checked })} />
          {!numeric && <Checkbox label={t('sheets.dv.dropdown')} checked={form.dropdown} onChange={(event) => setForm({ ...form, dropdown: event.target.checked })} />}
          <Checkbox label={t('sheets.dv.reject')} checked={form.reject} onChange={(event) => setForm({ ...form, reject: event.target.checked })} />
          <div className="flex justify-end"><Button variant="filled" disabled={!valid} onClick={submit}>{t('sheets.dv.add')}</Button></div>
        </section>
      </div>
    </Dialog>
  )
}
