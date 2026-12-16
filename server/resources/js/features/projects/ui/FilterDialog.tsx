import { useState } from 'react'
import { Button } from '@/ui/Button'
import { Dialog, DialogActions } from '@/ui/Dialog'
import { TextField } from '@/ui/Fields'
import { projectsApi } from '../data/projectsApi'
import { useProjectsT } from '../messages'
import { act } from '../model/act'

export function FilterDialog({ query, onClose }: { query: string; onClose: () => void }) {
  const t = useProjectsT()
  const [name, setName] = useState('')
  const submit = async () => {
    if (await act(() => projectsApi.saveFilter({ name: name.trim(), query }))) onClose()
  }
  return (
    <Dialog open onOpenChange={(next) => (next ? undefined : onClose())} title={t('prj.filter.save')} width={400}>
      <form onSubmit={(event) => { event.preventDefault(); if (name.trim()) void submit() }}>
        <TextField label={t('prj.filter.name')} value={name} autoFocus onChange={(event) => setName(event.target.value)} />
        <DialogActions>
          <Button variant="text" onClick={onClose}>{t('prj.cancel')}</Button>
          <Button variant="text" type="submit" disabled={name.trim() === ''}>{t('prj.save')}</Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}
