import { router } from '@inertiajs/react'
import Box from '@mui/material/Box'
import { Button } from '@/ui/Button'
import Link from '@mui/material/Link'
import MuiBreadcrumbs from '@mui/material/Breadcrumbs'
import Typography from '@mui/material/Typography'
import type { Crumb } from '@/types/api'
import { urls } from '@/http/url'
import { useT } from '@/i18n'
import { IconButton } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { Menu, type MenuEntry } from '@/ui/Menu'
import { useDropTarget } from '@/ui/hooks/dnd'
import { ArrowLeftIcon, ChevronDownIcon, ChevronRightIcon, FolderIcon } from 'lucide-react'

const VISIBLE_TAIL = 2

type Props = {
  crumbs: readonly Crumb[]
  rootLabel: string
  currentMenu: MenuEntry[]
  onDropEntries: (ids: readonly number[], folderId: number) => void
}

function CrumbLink({ crumb, href, label, onDropEntries }: { crumb: Crumb; href: string; label: string; onDropEntries: Props['onDropEntries'] }) {
  const drop = useDropTarget({ onEntries: (ids) => onDropEntries(ids, crumb.id) })
  return (
    <Link
            href={href}
     
      underline="none"
      color="text.secondary"
      variant="h6"
      {...drop.bind}
      sx={{ px: 1, mx: -1, py: 0.5, borderRadius: 2, outline: drop.isOver ? '2px solid var(--mui-palette-primary-main)' : 'none', '&:hover': { backgroundColor: 'action.hover' } }}
    >
      {label}
    </Link>
  )
}

export function Breadcrumbs({ crumbs, rootLabel, currentMenu, onDropEntries }: Props) {
  const t = useT()
  const current = crumbs[crumbs.length - 1]
  const ancestors = crumbs.slice(0, -1)
  const parent = ancestors[ancestors.length - 1]
  const hidden = ancestors.length > VISIBLE_TAIL ? ancestors.slice(0, ancestors.length - VISIBLE_TAIL) : []
  const shown = ancestors.slice(hidden.length)
  const rootId = crumbs[0]?.id
  const hiddenMenu: MenuEntry[] = hidden.map((crumb) => ({
    id: String(crumb.id),
    label: crumb.name,
    icon: FolderIcon,
    onSelect: () => router.visit(crumb.id === rootId ? '/files' : urls.folder(crumb.id)),
  }))
  const title = current ? (crumbs.length === 1 ? rootLabel : current.name) : ''
  return (
    <Box component="nav" aria-label={t('files.breadcrumbs')} sx={{ display: 'flex', alignItems: 'center', minWidth: 0 }}>
      {parent ? (
        <Box sx={{ display: { xs: 'block', sm: 'none' }, mr: 0.5 }}>
          <IconButton icon={ArrowLeftIcon} label={t('common.back')} onClick={() => router.visit(parent.id === rootId ? '/files' : urls.folder(parent.id))} />
        </Box>
      ) : null}
      <MuiBreadcrumbs maxItems={99} separator={<Icon icon={ChevronRightIcon} size={20} />} sx={{ display: { xs: parent ? 'none' : 'block', sm: 'block' }, minWidth: 0 }}>
        {hidden.length > 0 ? (
          <Menu trigger={<Button aria-label={t('files.moreFolders')}>…</Button>} entries={hiddenMenu} />
        ) : null}
        {shown.map((crumb) => (
          <CrumbLink key={crumb.id} crumb={crumb} href={crumb.id === rootId ? '/files' : urls.folder(crumb.id)} label={crumb.id === rootId ? rootLabel : crumb.name} onDropEntries={onDropEntries} />
        ))}
        {current ? (
          <Menu
            trigger={
              <Button variant="quiet" aria-current="page" endIcon={ChevronDownIcon}>
                <Typography variant="h6" component="span" noWrap sx={{ maxWidth: '40vw' }}>
                  {title}
                </Typography>
              </Button>
            }
            entries={currentMenu}
          />
        ) : null}
      </MuiBreadcrumbs>
      {parent ? (
        <Typography variant="h6" noWrap sx={{ display: { xs: 'block', sm: 'none' } }}>
          {title}
        </Typography>
      ) : null}
    </Box>
  )
}
