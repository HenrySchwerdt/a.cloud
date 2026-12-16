import { useState } from 'react'
import Box from '@mui/material/Box'
import List from '@mui/material/List'
import ListItemButton from '@mui/material/ListItemButton'
import Typography from '@mui/material/Typography'
import { useLocale, useT } from '@/i18n'
import { Button } from '@/ui/Button'
import { Dialog } from '@/ui/Dialog'
import { Checkbox, TextField } from '@/ui/Fields'
import { useAsyncResult } from '@/ui/hooks/useAsyncResult'
import type { WikiPageHit, WikiPageView, WikiSpaceView } from '@/types/api'
import { navigate, send, wikiApi } from '../data/api'

type Props = { mode: 'move' | 'copy'; page: WikiPageView; space: WikiSpaceView; onClose: () => void }

const NONE: WikiPageHit[] = []

export function MoveDialog({ mode, page, space, onClose }: Props) {
  const t = useT()
  const locale = useLocale()
  const [query, setQuery] = useState('')
  const [children, setChildren] = useState(true)
  const hits = useAsyncResult(query.trim() ? query.trim() : null, (text) => wikiApi.find(text), NONE)
  const choices = hits.filter((hit) => hit.id !== page.id)
  const run = (spaceId: number, parentId: number | null) => {
    if (mode === 'move') send('post', `/wiki/pages/${page.id}/move`, { spaceId, parentId, beforeId: null }, { onSuccess: onClose })
    else navigate('post', `/wiki/pages/${page.id}/copy`, { spaceId, parentId, withChildren: children, locale })
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => (open ? undefined : onClose())}
      title={mode === 'move' ? t('wiki.move.title') : t('wiki.copy.title')}
      description={t('wiki.move.body')}
      width={520}
      closeLabel={t('wiki.close')}
      actions={
        <>
          <Button variant="text" onClick={onClose}>
            {t('wiki.cancel')}
          </Button>
          <Button variant="tonal" onClick={() => run(space.id, null)}>
            {t('wiki.move.top', { space: space.name })}
          </Button>
        </>
      }
    >
      <Box sx={{ display: 'grid', gap: 1, pt: 1 }}>
        <TextField label={t('wiki.move.search')} value={query} autoFocus onChange={(event) => setQuery(event.target.value)} />
        {mode === 'copy' ? <Checkbox label={t('wiki.copy.children')} checked={children} onChange={(event) => setChildren(event.target.checked)} /> : null}
        <List dense aria-label={t('wiki.move.results')} sx={{ maxHeight: 240, overflowY: 'auto' }}>
          {choices.map((hit) => (
            <ListItemButton key={hit.id} onClick={() => run(hit.spaceId, hit.id)} sx={{ gap: 1.5 }}>
              <Typography component="span">{hit.emoji || '📄'}</Typography>
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="body2" noWrap>
                  {hit.title}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {hit.spaceName}
                </Typography>
              </Box>
            </ListItemButton>
          ))}
        </List>
      </Box>
    </Dialog>
  )
}
