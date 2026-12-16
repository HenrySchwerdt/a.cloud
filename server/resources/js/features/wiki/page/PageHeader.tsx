import { useState } from 'react'
import Box from '@mui/material/Box'
import Breadcrumbs from '@mui/material/Breadcrumbs'
import Typography from '@mui/material/Typography'
import { useT } from '@/i18n'
import { Button, IconButton } from '@/ui/Button'
import { Menu, type MenuEntry } from '@/ui/Menu'
import { Pressable } from '@/ui/kit'
import { printPage } from '@/ui/hooks/saveText'
import type { WikiNode, WikiPageView, WikiSpaceView } from '@/types/api'
import { navigate, send, visit } from '../data/api'
import { LookDialog } from '../dialogs/LookDialog'
import { MoveDialog } from '../dialogs/MoveDialog'
import { RestrictionsDialog } from '../dialogs/RestrictionsDialog'
import { TemplateDialog } from '../dialogs/TemplateDialog'
import { canComment, canEdit } from '../model/context'
import { ArchiveIcon, BellIcon, CopyIcon, EllipsisVerticalIcon, FileIcon, FolderInputIcon, HistoryIcon, HouseIcon, LockIcon, MessageSquareTextIcon, PencilIcon, PrinterIcon, StarIcon, Trash2Icon } from 'lucide-react'

type Props = { page: WikiPageView; space: WikiSpaceView; crumbs: readonly WikiNode[]; commentCount: number; panel: boolean; onPanel: () => void }

type Dialog = 'move' | 'copy' | 'restrict' | 'look' | 'template' | null

export function PageHeader({ page, space, crumbs, commentCount, panel, onPanel }: Props) {
  const t = useT()
  const [dialog, setDialog] = useState<Dialog>(null)
  const editor = canEdit(page.role) && !space.archived
  const star = () => send('put', `/wiki/pages/${page.id}/star`, { on: !page.starred, emoji: null })
  const watch = () => send('put', `/wiki/pages/${page.id}/watch`, { on: !page.watching, emoji: null })
  const state = (value: string) => navigate('put', `/wiki/pages/${page.id}/state`, { state: value })
  const entries: MenuEntry[] = [
    { id: 'history', label: t('wiki.page.history'), icon: HistoryIcon, onSelect: () => visit(`/wiki/pages/${page.id}/history`) },
    { id: 'print', label: t('wiki.page.print'), icon: PrinterIcon, onSelect: printPage },
    ...(editor
      ? ([
          { kind: 'separator', id: 's1' },
          { id: 'look', label: t('wiki.page.look'), icon: PencilIcon, onSelect: () => setDialog('look') },
          { id: 'copy', label: t('wiki.page.copy'), icon: CopyIcon, onSelect: () => setDialog('copy') },
          { id: 'move', label: t('wiki.page.move'), icon: FolderInputIcon, onSelect: () => setDialog('move') },
          { id: 'restrict', label: t('wiki.page.restrict'), icon: LockIcon, onSelect: () => setDialog('restrict') },
          { id: 'template', label: t('wiki.page.template'), icon: FileIcon, onSelect: () => setDialog('template') },
          ...(space.role === 'admin' ? [{ id: 'home', label: t('wiki.page.home'), icon: HouseIcon, onSelect: () => send('put', `/wiki/spaces/${space.id}/home`, { pageId: page.id }) }] : []),
          { kind: 'separator', id: 's2' },
          { id: 'archive', label: t('wiki.page.archive'), icon: ArchiveIcon, onSelect: () => state('archived') },
          { id: 'trash', label: t('wiki.page.trash'), icon: Trash2Icon, danger: true, onSelect: () => state('trashed') },
        ] satisfies MenuEntry[])
      : []),
  ]
  return (
    <Box sx={{ position: 'sticky', top: 0, zIndex: 3, bgcolor: 'background.paper', display: 'flex', alignItems: 'center', gap: 1, px: { xs: 2, md: 4 }, py: 1, minHeight: 56, borderBottom: 1, borderColor: 'divider', '@media print': { display: 'none' } }}>
      <Breadcrumbs aria-label={t('wiki.breadcrumb')} sx={{ flex: 1, minWidth: 0, '& .MuiBreadcrumbs-ol': { flexWrap: 'nowrap' } }}>
        <Pressable href={space.homePageId ? `/wiki/pages/${space.homePageId}` : '/wiki/spaces'} sx={{ color: 'text.secondary', typography: 'body2', '&:hover': { textDecoration: 'underline' } }}>
          {space.emoji} {space.name}
        </Pressable>
        {crumbs.map((node) => (
          <Pressable key={node.id} href={`/wiki/pages/${node.id}`} sx={{ color: 'text.secondary', typography: 'body2', '&:hover': { textDecoration: 'underline' } }}>
            {node.title}
          </Pressable>
        ))}
        <Typography variant="body2" color="text.primary" noWrap>
          {page.title}
        </Typography>
      </Breadcrumbs>
      <IconButton icon={StarIcon} filled={page.starred} label={page.starred ? t('wiki.page.unstar') : t('wiki.page.star')} onClick={star} />
      <IconButton icon={BellIcon} filled={page.watching} label={page.watching ? t('wiki.page.unwatch') : t('wiki.page.watch')} onClick={watch} />
      {canComment(page.role) || commentCount > 0 ? (
        <Button variant={panel ? 'tonal' : 'text'} icon={MessageSquareTextIcon} onClick={onPanel}>
          {commentCount > 0 ? t('wiki.comments.count', { n: commentCount }) : t('wiki.comments')}
        </Button>
      ) : null}
      {editor ? (
        <Button variant="filled" icon={PencilIcon} href={`/wiki/pages/${page.id}/edit`}>
          {t('wiki.page.edit')}
        </Button>
      ) : null}
      <Menu align="end" trigger={<IconButton icon={EllipsisVerticalIcon} label={t('wiki.page.more')} />} entries={entries} />
      {dialog === 'move' || dialog === 'copy' ? <MoveDialog mode={dialog} page={page} space={space} onClose={() => setDialog(null)} /> : null}
      {dialog === 'restrict' ? <RestrictionsDialog pageId={page.id} onClose={() => setDialog(null)} /> : null}
      {dialog === 'look' ? <LookDialog pageId={page.id} emoji={page.emoji} cover={page.cover} onClose={() => setDialog(null)} /> : null}
      {dialog === 'template' ? <TemplateDialog pageId={page.id} defaultTitle={page.title} onClose={() => setDialog(null)} /> : null}
    </Box>
  )
}
