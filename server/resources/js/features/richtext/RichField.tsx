import { useState, type ReactNode } from 'react'
import type { DocNode } from '@/types/api'
import { Frame } from '@/ui/Box'
import { Button } from '@/ui/Button'
import { RowButton } from '@/ui/kit'
import { cn } from '@/ui/cn'
import { useLocale } from '@/i18n'
import { askText } from '@/ui/hooks/prompt'
import { compactSurface, createCompactEngine, setLink, type DocsEngine } from '@/features/office'
import { CompactToolbar, type CompactToolbarLabels } from './CompactToolbar'
import { Suggestions, type Source } from './Suggestions'
import styles from './richtext.module.css'

export type RichLabels = CompactToolbarLabels & { save: string; cancel: string; placeholder: string; field: string; linkPrompt: string }

export type RichFieldProps = {
  value: DocNode | null
  version: string | number
  labels: RichLabels
  readOnly?: boolean
  editOnStart?: boolean
  source?: Source
  onSave: (value: DocNode | null) => Promise<void> | void
  resetOnSave?: boolean
  footer?: ReactNode
}

function isBlank(doc: DocNode): boolean {
  const text = (node: DocNode): string => (node.text ?? '') + (node.content ?? []).map(text).join('')
  return text(doc).trim() === ''
}

function Surface({ engine }: { engine: DocsEngine }) {
  return <div ref={(element: HTMLElement | null) => engine.attach(element)} className={cn(compactSurface, styles.field, 'text-foreground')} />
}

function Reading({ value, labels, onEdit, readOnly }: { value: DocNode | null; labels: RichLabels; onEdit: () => void; readOnly: boolean }) {
  const locale = useLocale()
  const engine = createCompactEngine(value, { readOnly: true, label: labels.field, lang: locale, onChange: () => undefined })
  const empty = value === null || isBlank(value)
  if (empty) {
    return readOnly ? null : (
      <RowButton onClick={onEdit} className="cursor-text px-3 py-2 text-sm text-muted-foreground">
        {labels.placeholder}
      </RowButton>
    )
  }
  return (
    <div onClick={readOnly ? undefined : onEdit} className={cn('-mx-3 rounded-md px-3 py-1', readOnly ? 'cursor-default' : 'cursor-text hover:bg-accent')}>
      <Surface engine={engine} />
    </div>
  )
}

function Editing({ value, labels, source, onDone, onSave, footer }: { value: DocNode | null; labels: RichLabels; source?: Source; onDone: () => void; onSave: RichFieldProps['onSave']; footer?: ReactNode }) {
  const locale = useLocale()
  const engine = createCompactEngine(value, { readOnly: false, label: labels.field, lang: locale, onChange: () => undefined })
  const [busy, setBusy] = useState(false)
  const save = async () => {
    const doc = engine.model().doc
    setBusy(true)
    try {
      await onSave(isBlank(doc) ? null : doc)
      onDone()
    } finally {
      setBusy(false)
    }
  }
  const body = (
    <div className="scroll-thin max-h-105 min-h-18 overflow-y-auto px-3 py-2">
      <Surface engine={engine} />
    </div>
  )
  const link = () => {
    const href = askText(labels.linkPrompt, 'https://')
    if (href !== null) engine.exec(setLink(href.trim() === '' ? null : href.trim()))
  }
  return (
    <Frame
      tone="selected"
      className="relative bg-background"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && !event.defaultPrevented) onDone()
        if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) void save()
      }}
    >
      <CompactToolbar engine={engine} labels={labels} onLink={link} />
      {source ? <Suggestions engine={engine} source={source}>{body}</Suggestions> : body}
      <div className="flex items-center gap-2 px-2 pb-2">
        <Button variant="filled" compact onClick={() => void save()} disabled={busy}>{labels.save}</Button>
        <Button variant="text" compact onClick={onDone}>{labels.cancel}</Button>
        {footer}
      </div>
    </Frame>
  )
}

export function RichField({ value, version, labels, readOnly = false, editOnStart = false, source, onSave, resetOnSave = false, footer }: RichFieldProps) {
  const [state, setState] = useState<{ editing: boolean | null; round: number }>({ editing: null, round: 0 })
  const { round } = state
  if ((state.editing ?? editOnStart) && !readOnly) {
    return (
      <Editing
        key={`edit-${round}`}
        value={resetOnSave ? null : value}
        labels={labels}
        source={source}
        footer={footer}
        onSave={onSave}
        onDone={() => {
          setState({ editing: false, round: round + 1 })
        }}
      />
    )
  }
  return <Reading key={`read-${version}-${round}`} value={value} labels={labels} readOnly={readOnly} onEdit={() => setState({ ...state, editing: true })} />
}
