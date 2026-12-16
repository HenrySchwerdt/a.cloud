import { useState } from 'react'
import List from '@mui/material/List'
import ListItem from '@mui/material/ListItem'
import ListItemIcon from '@mui/material/ListItemIcon'
import ListItemText from '@mui/material/ListItemText'
import Typography from '@mui/material/Typography'
import { Dialog } from '@/ui/Dialog'
import { FileTypeIcon } from '@/ui/FileTypeIcon'
import { ListAction, SearchInput } from '@/ui/kit'
import { useDebounced } from '@/ui/hooks/useDebounced'
import { useLoadOnChange } from '@/ui/hooks/useLoadOnChange'

export type PickableFile = { id: number; name: string; mime: string }

type Props = { title: string; placeholder: string; emptyText: string; search: (query: string) => Promise<PickableFile[]>; onPick: (entry: PickableFile) => void; onClose: () => void }

export function FileNodePicker({ title, placeholder, emptyText, search, onPick, onClose }: Props) {
  const [text, setText] = useState('')
  const [entries, setEntries] = useState<PickableFile[]>([])
  const query = useDebounced(text.trim(), 200)
  useLoadOnChange(query, () => {
    if (query === '') return
    void search(query).then(setEntries)
  })
  const shown = query === '' ? [] : entries
  return (
    <Dialog open onOpenChange={(next) => (next ? undefined : onClose())} title={title} width={480}>
      <SearchInput autoFocus value={text} placeholder={placeholder} onChange={(event) => setText(event.target.value)} inputProps={{ 'aria-label': placeholder }} sx={{ mb: 1 }} />
      <List disablePadding sx={{ minHeight: 200, maxHeight: 320, overflowY: 'auto' }}>
        {shown.map((entry) => (
          <ListItem key={entry.id} disablePadding>
            <ListAction variant="compact" onClick={() => onPick(entry)}>
              <ListItemIcon><FileTypeIcon mime={entry.mime} name={entry.name} isDir={false} /></ListItemIcon>
              <ListItemText primary={entry.name} />
            </ListAction>
          </ListItem>
        ))}
        {query !== '' && shown.length === 0 ? <Typography sx={{ p: 2, color: 'text.secondary' }}>{emptyText}</Typography> : null}
      </List>
    </Dialog>
  )
}
