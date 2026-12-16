import { useState, type ReactNode } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import type { DocNode } from '@/types/api'
import { Button } from '@/ui/Button'
import { useLocale } from '@/i18n'
import { compactSurface, createCompactEngine, setLink, type DocsEngine } from '@/features/office/docs/compact'
import { FormatBar, type FormatLabels } from './FormatBar'
import { Suggestions, type Source } from './Suggestions'

export type RichLabels = FormatLabels & { save: string; cancel: string; placeholder: string; field: string; linkPrompt: string }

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

const SURFACE = { '&&': { color: 'text.primary', colorScheme: 'inherit' }, '& .ProseMirror': { minHeight: '1.6em' }, '& .ProseMirror p': { margin: 0 } } as const

function isBlank(doc: DocNode): boolean {
  const text = (node: DocNode): string => (node.text ?? '') + (node.content ?? []).map(text).join('')
  return text(doc).trim() === ''
}

function Surface({ engine }: { engine: DocsEngine }) {
  return <Box ref={(element: HTMLElement | null) => engine.attach(element)} className={compactSurface} sx={SURFACE} />
}

function Reading({ value, labels, onEdit, readOnly }: { value: DocNode | null; labels: RichLabels; onEdit: () => void; readOnly: boolean }) {
  const locale = useLocale()
  const [engine] = useState(() => createCompactEngine(value, { readOnly: true, label: labels.field, lang: locale, onChange: () => undefined }))
  const empty = value === null || isBlank(value)
  if (empty) {
    return readOnly ? null : (
      <Box component="button" type="button" onClick={onEdit} sx={{ all: 'unset', cursor: 'text', display: 'block', width: '100%', boxSizing: 'border-box', px: 1.5, py: 1, borderRadius: 1, color: 'text.secondary', '&:hover': { bgcolor: 'action.hover' }, '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main' } }}>
        <Typography variant="body2" color="inherit">{labels.placeholder}</Typography>
      </Box>
    )
  }
  return (
    <Box onClick={readOnly ? undefined : onEdit} sx={{ cursor: readOnly ? 'default' : 'text', borderRadius: 1, px: 1.5, py: 0.5, mx: -1.5, '&:hover': readOnly ? undefined : { bgcolor: 'action.hover' } }}>
      <Surface engine={engine} />
    </Box>
  )
}

function Editing({ value, labels, source, onDone, onSave, footer }: { value: DocNode | null; labels: RichLabels; source?: Source; onDone: () => void; onSave: RichFieldProps['onSave']; footer?: ReactNode }) {
  const locale = useLocale()
  const [engine] = useState(() => createCompactEngine(value, { readOnly: false, label: labels.field, lang: locale, onChange: () => undefined }))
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
    <Box sx={{ px: 1.5, py: 1, minHeight: 72, maxHeight: 420, overflowY: 'auto' }}>
      <Surface engine={engine} />
    </Box>
  )
  const link = () => {
    const href = window.prompt(labels.linkPrompt, 'https://')
    if (href !== null) engine.exec(setLink(href.trim() === '' ? null : href.trim()))
  }
  return (
    <Box
      onKeyDown={(event) => {
        if (event.key === 'Escape' && !event.defaultPrevented) onDone()
        if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) void save()
      }}
      sx={{ border: '1px solid', borderColor: 'primary.main', borderRadius: 1, bgcolor: 'background.paper', position: 'relative' }}
    >
      <FormatBar engine={engine} labels={labels} onLink={link} />
      {source ? <Suggestions engine={engine} source={source}>{body}</Suggestions> : body}
      <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', px: 1, pb: 1 }}>
        <Button variant="filled" compact onClick={() => void save()} disabled={busy}>{labels.save}</Button>
        <Button variant="text" compact onClick={onDone}>{labels.cancel}</Button>
        {footer}
      </Box>
    </Box>
  )
}

export function RichField({ value, version, labels, readOnly = false, editOnStart = false, source, onSave, resetOnSave = false, footer }: RichFieldProps) {
  const [editing, setEditing] = useState(editOnStart && !readOnly)
  const [round, setRound] = useState(0)
  if (editing && !readOnly) {
    return (
      <Editing
        key={`edit-${round}`}
        value={resetOnSave ? null : value}
        labels={labels}
        source={source}
        footer={footer}
        onSave={onSave}
        onDone={() => {
          setEditing(false)
          setRound((n) => n + 1)
        }}
      />
    )
  }
  return <Reading key={`read-${version}-${round}`} value={value} labels={labels} readOnly={readOnly} onEdit={() => setEditing(true)} />
}
