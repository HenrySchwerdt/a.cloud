import { useReducer, useRef } from 'react'
import Box from '@mui/material/Box'
import LinearProgress from '@mui/material/LinearProgress'
import Typography from '@mui/material/Typography'
import type { ImportResult } from '@/types/api'
import { Button, IconButton } from '@/ui/Button'
import { FilePicker } from '@/ui/FilePicker'
import { Select } from '@/ui/kit'
import { splitCards } from '../model/vcf'
import { useContactActions } from '../state/actions'
import { useContacts } from '../state/context'
import { Icon } from '@/ui/Icon'
import { ArrowLeftIcon, CheckIcon, FileUpIcon } from 'lucide-react'

const PER_CALL = 1000

type State = { phase: 'idle' } | { phase: 'running'; done: number; total: number } | { phase: 'done'; result: ImportResult; name: string } | { phase: 'empty'; name: string }

export function ImportScreen({ book }: { book: string | null }) {
  const { t, go, books, defaultBook } = useContacts()
  const actions = useContactActions()
  const input = useRef<HTMLInputElement>(null)
  const [state, set] = useReducer((_: State, next: State) => next, { phase: 'idle' })
  const [target, pick] = useReducer((_: string, next: string) => next, book ?? defaultBook)

  const run = async (files: FileList) => {
    const file = files[0]
    if (!file) return
    const parts = splitCards(await file.text(), PER_CALL)
    if (parts.length === 0) {
      set({ phase: 'empty', name: file.name })
      return
    }
    const total: ImportResult = { created: 0, skipped: 0, failed: [], changeId: null }
    const changeIds: string[] = []
    set({ phase: 'running', done: 0, total: parts.length })
    for (const [at, part] of parts.entries()) {
      const result = await actions.importText(target, part)
      if (!result) {
        actions.finishImport(total.created, changeIds)
        set({ phase: 'idle' })
        return
      }
      if (result.changeId) changeIds.push(result.changeId)
      total.created += result.created
      total.skipped += result.skipped
      total.failed.push(...result.failed)
      set({ phase: 'running', done: at + 1, total: parts.length })
    }
    actions.finishImport(total.created, changeIds)
    set({ phase: 'done', result: total, name: file.name })
  }

  return (
    <Box sx={{ maxWidth: 640, mx: 'auto', px: { xs: 2, sm: 3 }, pb: 6 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, py: 1.5 }}>
        <IconButton icon={ArrowLeftIcon} label={t('con.back')} onClick={() => go({ kind: 'list', label: null, book: null })} />
        <Typography component="h1" variant="h4">{t('con.nav.import')}</Typography>
      </Box>
      <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 2, p: 3, display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Typography sx={{ fontSize: 14, color: 'text.secondary' }}>{t('con.import.body')}</Typography>
        {books.length > 1 ? (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Typography sx={{ fontSize: 14 }}>{t('con.import.into')}</Typography>
            <Select field label={t('con.import.into')} value={target} options={books.map((entry) => ({ value: entry.id, label: entry.name, text: entry.name }))} onChange={pick} width={200} />
          </Box>
        ) : null}
        <Box>
          <Button variant="filled" icon={FileUpIcon} disabled={state.phase === 'running'} onClick={() => input.current?.click()}>{t('con.import.choose')}</Button>
          <FilePicker ref={input} onFiles={(files) => void run(files)} />
        </Box>
        {state.phase === 'running' ? <LinearProgress variant="determinate" value={(state.done / state.total) * 100} aria-label={t('con.import.running')} /> : null}
        <Box aria-live="polite" role="status">
          {state.phase === 'empty' ? <Typography sx={{ color: 'error.main', fontSize: 14 }}>{t('con.import.empty', { name: state.name })}</Typography> : null}
          {state.phase === 'done' ? (
            <Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'success.main' }}>
                <Icon icon={CheckIcon} size={22} />
                <Typography sx={{ fontWeight: 500 }}>{t('con.import.done', { name: state.name })}</Typography>
              </Box>
              <Typography sx={{ fontSize: 14, mt: 1 }}>{t.plural('con.import.created', state.result.created)}</Typography>
              {state.result.skipped > 0 ? <Typography sx={{ fontSize: 14 }}>{t.plural('con.import.skipped', state.result.skipped)}</Typography> : null}
              {state.result.failed.length > 0 ? (
                <Box component="section" aria-label={t('con.import.failed')} sx={{ mt: 1 }}>
                  <Typography sx={{ fontSize: 14, color: 'error.main' }}>{t.plural('con.import.failedCount', state.result.failed.length)}</Typography>
                  <Box component="ul" sx={{ m: 0, pl: 3, fontSize: 13, color: 'text.secondary' }}>
                    {state.result.failed.slice(0, 20).map((reason, at) => <li key={at}>{reason}</li>)}
                  </Box>
                </Box>
              ) : null}
              <Box sx={{ mt: 2, display: 'flex', gap: 1 }}>
                <Button variant="tonal" onClick={() => go({ kind: 'list', label: null, book: null })}>{t('con.import.show')}</Button>
                <Button variant="text" onClick={() => void actions.undo().then(() => set({ phase: 'idle' }))}>{t('con.undo')}</Button>
              </Box>
            </Box>
          ) : null}
        </Box>
      </Box>
    </Box>
  )
}
