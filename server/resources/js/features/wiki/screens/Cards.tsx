import type { ReactNode } from 'react'
import Box from '@mui/material/Box'
import { Pressable } from '@/ui/kit'
import Typography from '@mui/material/Typography'
import { useFormat, useT } from '@/i18n'
import type { WikiRecent, WikiSpaceView } from '@/types/api'

export function Section({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <Box component="section" sx={{ mb: 4 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', mb: 1.5 }}>
        <Typography component="h2" variant="h6" sx={{ flex: 1, fontWeight: 400 }}>
          {title}
        </Typography>
        {action}
      </Box>
      {children}
    </Box>
  )
}

export function SpaceCard({ space }: { space: WikiSpaceView }) {
  const t = useT()
  return (
    <Pressable href={space.homePageId ? `/wiki/pages/${space.homePageId}` : `/wiki/spaces/${space.key}`} sx={{ display: 'flex', alignItems: 'center', gap: 2, p: 2, border: 1, borderColor: 'divider', borderRadius: 3, textAlign: 'left', justifyContent: 'flex-start', '&:hover': { bgcolor: 'action.hover' } }}>
      <Box aria-hidden sx={{ width: 48, height: 48, borderRadius: 2, display: 'grid', placeItems: 'center', fontSize: 26, bgcolor: 'primaryContainer.main' }}>
        {space.emoji || '📚'}
      </Box>
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="subtitle1" noWrap>
          {space.name}
        </Typography>
        <Typography variant="caption" color="text.secondary" noWrap component="div">
          {space.personal ? t('wiki.space.personal') : space.key} · {t(`wiki.role.${space.role}`)}
        </Typography>
        {space.description ? (
          <Typography variant="body2" color="text.secondary" noWrap>
            {space.description}
          </Typography>
        ) : null}
      </Box>
    </Pressable>
  )
}

export function RecentRow({ item }: { item: WikiRecent }) {
  const format = useFormat()
  return (
    <Pressable href={`/wiki/pages/${item.id}`} sx={{ display: 'flex', alignItems: 'center', gap: 1.5, width: '100%', justifyContent: 'flex-start', px: 1.5, py: 1, borderRadius: 2, textAlign: 'left', '&:hover': { bgcolor: 'action.hover' } }}>
      <Typography component="span" sx={{ fontSize: 22, width: 32, textAlign: 'center' }}>
        {item.emoji || '📄'}
      </Typography>
      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Typography variant="body1" noWrap>
          {item.title}
        </Typography>
        <Typography variant="caption" color="text.secondary" noWrap component="div">
          {item.spaceName}
          {item.editor ? ` · ${item.editor}` : ''}
        </Typography>
      </Box>
      <Typography variant="caption" color="text.secondary">
        {format.modified(item.at)}
      </Typography>
    </Pressable>
  )
}
