import { useState } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useT } from '@/i18n'
import { TagChip } from '@/ui/kit'
import { Button } from '@/ui/Button'
import { Dialog } from '@/ui/Dialog'
import { Skeleton } from '@/ui/Skeleton'
import { useAsyncResult } from '@/ui/hooks/useAsyncResult'
import type { WikiRestriction } from '@/types/api'
import { send, wikiApi } from '../data/api'
import { PeoplePicker, type Grantee } from './PeoplePicker'

type Props = { pageId: number; onClose: () => void }

const same = (left: Grantee, right: Grantee) => left.userId === right.userId && left.groupId === right.groupId

function split(rows: readonly WikiRestriction[], kind: string): Grantee[] {
  return rows.filter((row) => row.kind === kind).map((row) => ({ userId: row.userId, groupId: row.groupId, name: row.name }))
}

export function RestrictionsDialog({ pageId, onClose }: Props) {
  const t = useT()
  const loaded = useAsyncResult<WikiRestriction[] | null>('load', () => wikiApi.restrictions(pageId), null, 0)
  const [view, setView] = useState<Grantee[] | null>(null)
  const [edit, setEdit] = useState<Grantee[] | null>(null)
  const viewers = view ?? (loaded ? split(loaded, 'view') : null)
  const editors = edit ?? (loaded ? split(loaded, 'edit') : null)
  const ref = (grantee: Grantee) => ({ userId: grantee.userId, groupId: grantee.groupId })
  const save = () => send('put', `/wiki/pages/${pageId}/restrictions`, { view: (viewers ?? []).map(ref), edit: (editors ?? []).map(ref) }, { onSuccess: onClose })
  return (
    <Dialog
      open
      onOpenChange={(open) => (open ? undefined : onClose())}
      title={t('wiki.restrict.title')}
      description={t('wiki.restrict.body')}
      width={560}
      closeLabel={t('wiki.close')}
      actions={
        <>
          <Button variant="text" onClick={onClose}>
            {t('wiki.cancel')}
          </Button>
          <Button variant="filled" disabled={viewers === null} onClick={save}>
            {t('wiki.save')}
          </Button>
        </>
      }
    >
      {viewers === null || editors === null ? (
        <Skeleton height={120} />
      ) : (
        <Box sx={{ display: 'grid', gap: 3, pt: 1 }}>
          <Section title={t('wiki.restrict.view')} empty={t('wiki.restrict.everyone')} list={viewers} onChange={setView} />
          <Section title={t('wiki.restrict.edit')} empty={t('wiki.restrict.everyoneEdit')} list={editors} onChange={setEdit} />
        </Box>
      )}
    </Dialog>
  )
}

function Section({ title, empty, list, onChange }: { title: string; empty: string; list: Grantee[]; onChange: (next: Grantee[]) => void }) {
  return (
    <Box sx={{ display: 'grid', gap: 1 }}>
      <Typography variant="subtitle2">{title}</Typography>
      <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap' }}>
        {list.length === 0 ? (
          <Typography variant="body2" color="text.secondary">
            {empty}
          </Typography>
        ) : null}
        {list.map((entry) => (
          <TagChip key={`${entry.userId}-${entry.groupId}`} label={entry.name} onDelete={() => onChange(list.filter((other) => !same(other, entry)))} />
        ))}
      </Box>
      <PeoplePicker exclude={(row) => list.some((entry) => same(entry, row))} onPick={(row) => onChange([...list, row])} />
    </Box>
  )
}
