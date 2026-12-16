import Box from '@mui/material/Box'
import MuiCheckbox from '@mui/material/Checkbox'
import Typography from '@mui/material/Typography'
import type { MouseEvent } from 'react'
import type { ContactSummary } from '@/types/api'
import { IconButton } from '@/ui/Button'
import { Menu, type MenuEntry } from '@/ui/Menu'
import { Pressable, StatusChip } from '@/ui/kit'
import { Skeleton } from '@/ui/Skeleton'
import { useContactsT } from '../messages'
import { listName } from '../model/display'
import { hrefOf } from '../model/route'
import { ContactAvatar } from './ContactAvatar'
import { RowFrame, type Columns } from './Rows'
import { EllipsisVerticalIcon, PencilIcon, StarIcon } from 'lucide-react'

type Props = {
  contact: ContactSummary | undefined
  columns: Columns
  selected: boolean
  selecting: boolean
  tabIndex: number
  onOpen: (contact: ContactSummary) => void
  onToggle: (contact: ContactSummary) => void
  onEdit: (contact: ContactSummary) => void
  onStar: (contact: ContactSummary) => void
  canWrite: boolean
  menu: (contact: ContactSummary) => MenuEntry[]
}

const cell = { fontSize: 14, minWidth: 0, color: 'text.primary' } as const

export function ContactRow({ contact, columns, selected, selecting, tabIndex, onOpen, onToggle, onEdit, onStar, canWrite, menu }: Props) {
  const t = useContactsT()
  if (!contact) {
    return (
      <RowFrame columns={columns}>
        <Skeleton width={40} height={40} radius="50%" />
        <Skeleton width="60%" height={14} />
        {columns === 'narrow' ? <span /> : <Skeleton width="70%" height={14} />}
      </RowFrame>
    )
  }
  const name = listName(contact) || t('con.noName')
  const sub = contact.organization || contact.email || contact.phone || ''
  const stop = (event: MouseEvent) => event.stopPropagation()
  const open = (event: MouseEvent) => {
    event.preventDefault()
    onOpen(contact)
  }
  return (
    <Box
      role="listitem"
      onClick={() => onOpen(contact)}
      data-selected={selected}
      sx={{
        position: 'relative',
        cursor: 'pointer',
        bgcolor: selected ? 'secondaryContainer.main' : 'transparent',
        '&:hover': { bgcolor: selected ? 'secondaryContainer.main' : 'action.hover' },
        '&:hover .row-actions, &:focus-within .row-actions': { opacity: 1 },
        '&:hover .row-check, &:focus-within .row-check': { opacity: 1 },
        '&:hover .row-avatar, &:focus-within .row-avatar': { opacity: 0 },
      }}
    >
      <RowFrame columns={columns}>
        <Box sx={{ position: 'relative', width: 32, height: 32 }} onClick={stop}>
          <Box className="row-avatar" sx={{ position: 'absolute', inset: 0, opacity: selecting || selected ? 0 : 1, pointerEvents: 'none' }}>
            <ContactAvatar name={name} photo={contact.hasPhoto ? { book: contact.addressBookId, uid: contact.uid, etag: contact.etag } : null} />
          </Box>
          <MuiCheckbox
            className="row-check"
            checked={selected}
            onChange={() => onToggle(contact)}
            slotProps={{ input: { 'aria-label': t('con.select', { name }) } }}
            sx={{ position: 'absolute', inset: 0, m: 0, p: 0, opacity: selecting || selected ? 1 : 0, '&:focus-within': { opacity: 1 }, '& .MuiSvgIcon-root': { width: 20, height: 20, m: 'auto' } }}
          />
        </Box>
        <Box sx={{ minWidth: 0 }}>
          <Pressable href={hrefOf({ kind: 'detail', book: contact.addressBookId, uid: contact.uid })} onClick={open} sx={{ display: 'block', textAlign: 'left', maxWidth: '100%', borderRadius: 1, '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: 2 } }} tabIndex={tabIndex}>
            <Typography noWrap sx={{ ...cell, fontWeight: 500 }}>{name}</Typography>
          </Pressable>
          {columns === 'narrow' && sub ? <Typography noWrap sx={{ ...cell, color: 'text.secondary', fontSize: 13 }}>{sub}</Typography> : null}
        </Box>
        {columns === 'narrow' ? null : (
          <>
            <Typography noWrap sx={cell}>{contact.email ?? ''}</Typography>
            <Typography noWrap sx={cell}>{contact.phone ?? ''}</Typography>
          </>
        )}
        {columns === 'wide' ? (
          <>
            <Typography noWrap sx={cell}>{contact.organization}</Typography>
            <Box sx={{ display: 'flex', gap: 0.5, minWidth: 0, overflow: 'hidden' }}>
              {contact.labels.slice(0, 2).map((label) => <StatusChip key={label} label={label} />)}
              {contact.labels.length > 2 ? <StatusChip label={`+${contact.labels.length - 2}`} /> : null}
            </Box>
          </>
        ) : null}
        <Box onClick={stop} sx={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center' }}>
          {canWrite ? (
            <Box className={contact.isFavorite ? undefined : 'row-actions'} sx={{ opacity: contact.isFavorite ? 1 : { xs: 0, sm: 0 }, '&:focus-within': { opacity: 1 } }}>
              <IconButton small icon={StarIcon} filled={contact.isFavorite} label={contact.isFavorite ? t('con.favorite.remove') : t('con.favorite.add')} aria-pressed={contact.isFavorite} onClick={() => onStar(contact)} style={contact.isFavorite ? { color: 'var(--mui-palette-warning-main, #b45309)' } : undefined} />
            </Box>
          ) : null}
          <Box className="row-actions" sx={{ display: 'flex', opacity: { xs: columns === 'narrow' ? 1 : 0, sm: 0 }, '&:focus-within': { opacity: 1 } }}>
            {columns === 'narrow' || !canWrite ? null : <IconButton small icon={PencilIcon} label={t('con.edit')} onClick={() => onEdit(contact)} />}
            <Menu trigger={<IconButton small icon={EllipsisVerticalIcon} label={t('con.moreFor', { name })} />} entries={menu(contact)} align="end" />
          </Box>
        </Box>
      </RowFrame>
    </Box>
  )
}
