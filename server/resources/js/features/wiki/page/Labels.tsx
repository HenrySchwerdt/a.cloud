import { useState } from 'react'
import Box from '@mui/material/Box'
import { useT } from '@/i18n'
import { TagChip } from '@/ui/kit'
import { IconButton } from '@/ui/Button'
import { InlineInput } from '@/ui/kit'
import { send, visit } from '../data/api'
import { PlusIcon } from 'lucide-react'

type Props = { pageId: number; labels: readonly string[]; editable: boolean }

export function Labels({ pageId, labels, editable }: Props) {
  const t = useT()
  const [adding, setAdding] = useState(false)
  const [text, setText] = useState('')
  const save = (next: string[]) => send('put', `/wiki/pages/${pageId}/labels`, { labels: next })
  const add = () => {
    const label = text.trim().toLowerCase().replace(/\s+/g, '-')
    setText('')
    setAdding(false)
    if (label && !labels.includes(label)) save([...labels, label])
  }
  if (!editable && labels.length === 0) return null
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, flexWrap: 'wrap' }} aria-label={t('wiki.labels')} role="group">
      {labels.map((label) => (
        <TagChip key={label} label={label} onClick={() => visit(`/wiki/search?label=${encodeURIComponent(label)}`)} onDelete={editable ? () => save(labels.filter((entry) => entry !== label)) : undefined} />
      ))}
      {editable && adding ? (
        <InlineInput label={t('wiki.labels.add')} value={text} autoFocus width={140} placeholder={t('wiki.labels.placeholder')} onChange={(event) => setText(event.target.value)} onBlur={add} onKeyDown={(event) => (event.key === 'Enter' ? add() : event.key === 'Escape' ? setAdding(false) : undefined)} />
      ) : null}
      {editable && !adding ? <IconButton small icon={PlusIcon} label={t('wiki.labels.add')} onClick={() => setAdding(true)} /> : null}
    </Box>
  )
}
