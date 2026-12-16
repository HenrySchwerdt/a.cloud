import { useState, type ReactNode } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { Button, IconButton } from '@/ui/Button'
import { TextField } from '@/ui/Fields'
import { useScope } from '../state/context'
import { Trash2Icon } from 'lucide-react'

export function Block({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <Box component="section" sx={{ display: 'grid', gap: 1.5, p: 3, border: 1, borderColor: 'divider', borderRadius: 2, bgcolor: 'background.paper' }}>
      <Box>
        <Typography component="h2" sx={{ fontSize: 16, fontWeight: 500 }}>{title}</Typography>
        {hint ? <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>{hint}</Typography> : null}
      </Box>
      {children}
    </Box>
  )
}

export function ItemRow({ children, onRemove, removeLabel }: { children: ReactNode; onRemove?: () => void; removeLabel: string }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minHeight: 40, borderBottom: 1, borderColor: 'divider' }}>
      <Box sx={{ flex: 1, display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0 }}>{children}</Box>
      {onRemove ? <IconButton small icon={Trash2Icon} label={removeLabel} onClick={onRemove} /> : null}
    </Box>
  )
}

export function AddName({ label, extra, onAdd }: { label: string; extra?: ReactNode; onAdd: (name: string) => void }) {
  const { t } = useScope()
  const [name, setName] = useState('')
  return (
    <Box component="form" onSubmit={(event) => { event.preventDefault(); if (name.trim()) { onAdd(name.trim()); setName('') } }} sx={{ display: 'flex', alignItems: 'center', gap: 1.5, pt: 1 }}>
      <Box sx={{ flex: 1, maxWidth: 320 }}><TextField label={label} value={name} onChange={(event) => setName(event.target.value)} /></Box>
      {extra}
      <Button variant="tonal" type="submit" disabled={name.trim() === ''}>{t('prj.add')}</Button>
    </Box>
  )
}
