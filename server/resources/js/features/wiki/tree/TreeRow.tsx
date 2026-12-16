import type { DragEvent } from 'react'
import Box from '@mui/material/Box'
import { Pressable } from '@/ui/kit'
import ListItemButton from '@mui/material/ListItemButton'
import Typography from '@mui/material/Typography'
import { useT } from '@/i18n'
import { IconButton } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { useLoadOnChange } from '@/ui/hooks/useLoadOnChange'
import type { WikiNode } from '@/types/api'
import type { Groups } from '../model/tree'
import { ChevronRightIcon, PlusIcon } from 'lucide-react'

export type Zone = 'before' | 'inside' | 'after'

export type TreeContext = {
  groups: Groups
  shown: ReadonlySet<number>
  currentId: number | null
  writable: boolean
  hover: { id: number; zone: Zone } | null
  toggle: (id: number) => void
  load: (id: number) => void
  add: (parent: WikiNode) => void
  hoverOn: (target: { id: number; zone: Zone } | null) => void
  drop: (target: WikiNode, zone: Zone) => void
  dragStart: (event: DragEvent, node: WikiNode) => void
}

function zoneOf(event: DragEvent<HTMLElement>): Zone {
  const box = event.currentTarget.getBoundingClientRect()
  const ratio = (event.clientY - box.top) / Math.max(1, box.height)
  return ratio < 0.25 ? 'before' : ratio > 0.75 ? 'after' : 'inside'
}

function indicator(zone: Zone | undefined) {
  if (zone === 'inside') return { outline: '2px solid var(--mui-palette-primary-main)', outlineOffset: -2 }
  if (zone === 'before') return { boxShadow: 'inset 0 2px 0 var(--mui-palette-primary-main)' }
  if (zone === 'after') return { boxShadow: 'inset 0 -2px 0 var(--mui-palette-primary-main)' }
  return {}
}

export function TreeRow({ node, depth, ctx }: { node: WikiNode; depth: number; ctx: TreeContext }) {
  const t = useT()
  const open = ctx.shown.has(node.id)
  const children = ctx.groups.get(node.id)
  useLoadOnChange(`${node.id}:${open}:${children === undefined}`, () => {
    if (open && node.hasChildren && children === undefined) ctx.load(node.id)
  })
  const active = ctx.currentId === node.id
  const over = ctx.hover?.id === node.id ? ctx.hover.zone : undefined
  return (
    <>
      <Box sx={{ position: 'relative', '&:hover .tree-add, &:focus-within .tree-add': { opacity: 1 } }}>
        <ListItemButton
          href={`/wiki/pages/${node.id}`}
          selected={active}
          aria-current={active ? 'page' : undefined}
          draggable={ctx.writable}
          onDragStart={(event) => ctx.dragStart(event, node)}
          onDragOver={(event) => {
            if (!ctx.writable) return
            event.preventDefault()
            ctx.hoverOn({ id: node.id, zone: zoneOf(event) })
          }}
          onDragLeave={() => ctx.hoverOn(null)}
          onDrop={(event) => {
            event.preventDefault()
            ctx.drop(node, zoneOf(event))
          }}
          sx={{ pl: 0.5 + depth * 1.5, pr: ctx.writable ? 4 : 1, py: 0.25, minHeight: 32, gap: 0.5, ...indicator(over), '&.Mui-selected, &.Mui-selected:hover': { bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText' } }}
        >
          <Pressable
            aria-label={open ? t('wiki.tree.collapse') : t('wiki.tree.expand')}
            aria-expanded={node.hasChildren ? open : undefined}
            disabled={!node.hasChildren}
            onClick={(event) => {
              event.preventDefault()
              event.stopPropagation()
              ctx.toggle(node.id)
            }}
            sx={{ width: 24, height: 24, borderRadius: '50%', flex: 'none', color: 'inherit', visibility: node.hasChildren ? 'visible' : 'hidden' }}
          >
            <Box component="span" sx={{ display: 'inline-flex', flex: 'none', transform: open ? 'rotate(90deg)' : 'none', transition: 'transform 120ms' }}><Icon icon={ChevronRightIcon} size={18} /></Box>
          </Pressable>
          <Typography component="span" sx={{ width: 20, textAlign: 'center', flex: 'none', fontSize: 15 }}>
            {node.emoji || ''}
          </Typography>
          <Typography noWrap variant="body2" sx={{ flex: 1, fontWeight: active ? 500 : 400, color: 'inherit', opacity: node.published ? 1 : 0.65, fontStyle: node.published ? 'normal' : 'italic' }}>
            {node.title || t('wiki.untitled')}
          </Typography>
        </ListItemButton>
        {ctx.writable ? (
          <Box className="tree-add" sx={{ position: 'absolute', right: 2, top: '50%', transform: 'translateY(-50%)', opacity: { xs: 1, md: 0 } }}>
            <IconButton small icon={PlusIcon} label={t('wiki.tree.addChild')} onClick={() => ctx.add(node)} />
          </Box>
        ) : null}
      </Box>
      {open && children ? children.map((child) => <TreeRow key={child.id} node={child} depth={depth + 1} ctx={ctx} />) : null}
    </>
  )
}
