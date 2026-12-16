import { useState } from 'react'
import Box from '@mui/material/Box'
import List from '@mui/material/List'
import ListItemButton from '@mui/material/ListItemButton'
import Typography from '@mui/material/Typography'
import { usePage } from '@inertiajs/react'
import { useT } from '@/i18n'
import { IconButton } from '@/ui/Button'
import { NavItem } from '@/ui/NavItem'
import { Menu } from '@/ui/Menu'
import type { WikiNode } from '@/types/api'
import { send, visit } from '../data/api'
import { NewPageDialog } from '../dialogs/NewPageDialog'
import { canEdit, useWikiFrame } from '../model/context'
import { SpaceTree } from '../tree/SpaceTree'
import { EllipsisVerticalIcon, HouseIcon, LayoutGridIcon, PlusIcon, SearchIcon, SettingsIcon, StarIcon, Trash2Icon } from 'lucide-react'

export function WikiNav() {
  const t = useT()
  const { url } = usePage()
  const path = new URL(url, 'http://local').pathname
  const { space, page, tree, crumbs } = useWikiFrame()
  const [creating, setCreating] = useState<{ parent: number | null } | null>(null)
  const writable = canEdit(space?.role) && !space?.archived
  const add = (parent: WikiNode | null) => setCreating({ parent: parent?.id ?? null })
  return (
    <Box component="nav" aria-label={t('wiki.nav.label')} sx={{ display: 'flex', flexDirection: 'column', minHeight: 0, height: '100%', py: 1 }}>
      <List disablePadding>
        <NavItem href="/wiki" icon={HouseIcon} label={t('wiki.nav.overview')} active={path === '/wiki'} />
        <NavItem href="/wiki/spaces" icon={LayoutGridIcon} label={t('wiki.nav.spaces')} active={path === '/wiki/spaces'} />
        <NavItem href="/wiki/search" icon={SearchIcon} label={t('wiki.nav.search')} active={path === '/wiki/search'} />
      </List>
      {space ? (
        <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: 0, flex: 1, mt: 1.5, borderTop: 1, borderColor: 'divider', pt: 1 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', pr: 1 }}>
            <ListItemButton href={space.homePageId ? `/wiki/pages/${space.homePageId}` : '/wiki/spaces'} sx={{ flex: 1, gap: 1.5, minWidth: 0 }}>
              <Typography component="span" sx={{ fontSize: 20 }}>
                {space.emoji || '📚'}
              </Typography>
              <Typography noWrap variant="subtitle2" sx={{ fontWeight: 500 }}>
                {space.name}
              </Typography>
            </ListItemButton>
            <Menu
              align="end"
              trigger={<IconButton small icon={EllipsisVerticalIcon} label={t('wiki.space.menu')} />}
              entries={[
                ...(writable ? [{ id: 'new', label: t('wiki.page.new'), icon: PlusIcon, onSelect: () => add(null) }] : []),
                { id: 'star', label: space.starred ? t('wiki.space.unstar') : t('wiki.space.star'), icon: StarIcon, onSelect: () => send('put', `/wiki/spaces/${space.id}/star`, { on: !space.starred, emoji: null }) },
                { id: 'trash', label: t('wiki.space.trash'), icon: Trash2Icon, onSelect: () => visit(`/wiki/spaces/${space.key}/trash`) },
                ...(space.role === 'admin' ? [{ id: 'settings', label: t('wiki.space.settings'), icon: SettingsIcon, onSelect: () => visit(`/wiki/spaces/${space.key}/settings`) }] : []),
              ]}
            />
          </Box>
          <Box sx={{ overflowY: 'auto', minHeight: 0, flex: 1 }}>
            <SpaceTree key={space.id} space={space} initial={tree} crumbs={crumbs} currentId={page?.id ?? null} writable={writable} onAdd={add} />
          </Box>
        </Box>
      ) : null}
      {space && creating ? <NewPageDialog space={space} parent={creating.parent} onClose={() => setCreating(null)} /> : null}
    </Box>
  )
}
