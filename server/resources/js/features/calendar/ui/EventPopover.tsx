import type { ReactNode } from 'react'
import Box from '@mui/material/Box'
import Chip from '@mui/material/Chip'
import IconButton from '@mui/material/IconButton'
import Popover from '@mui/material/Popover'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import { useEnv } from '../state/env'
import type { Link, ParticipationStatus } from '../engine/model'
import type { Occurrence } from '../engine/occurrence'
import { CalendarIcon, type CalendarIconName } from './CalendarIcon'
import { swatchFor } from './palette'

type Props = {
  occurrence: Occurrence | null
  anchor: { x: number; y: number } | null
  calendarName: string
  calendarColor: string
  canEdit: boolean
  onClose: () => void
  onEdit: () => void
  onDelete: () => void
  onRsvp: (status: ParticipationStatus) => void
}

const LINK_ICONS: Record<Link['kind'], CalendarIconName> = { file: 'attach_file', mail: 'mail', chat: 'chat', other: 'link' }

function Row({ icon, children }: { icon: CalendarIconName; children: ReactNode }) {
  return (
    <Box sx={{ display: 'flex', gap: 2, alignItems: 'flex-start', py: 0.75 }}>
      <CalendarIcon name={icon} size={20} sx={{ color: 'text.secondary', mt: '2px' }} />
      <Box sx={{ minWidth: 0, flex: 1 }}>{children}</Box>
    </Box>
  )
}

export function EventPopover({ occurrence, anchor, calendarName, calendarColor, canEdit, onClose, onEdit, onDelete, onRsvp }: Props) {
  const { t, fmt, slots, myEmail } = useEnv()
  if (!occurrence || !anchor) return null
  const event = occurrence.source
  const swatch = swatchFor(occurrence.color ?? calendarColor)
  const guests = Object.entries(event.participants)
  const me = guests.find(([, participant]) => participant.email === myEmail)
  const links = Object.entries(event.links)
  const kinds: Array<Link['kind']> = ['file', 'mail', 'chat']
  return (
    <Popover
      open
      onClose={onClose}
      anchorReference="anchorPosition"
      anchorPosition={{ top: anchor.y, left: anchor.x }}
      transformOrigin={{ vertical: 'top', horizontal: 'left' }}
      slotProps={{ paper: { sx: { width: 448, maxWidth: 'calc(100vw - 16px)', borderRadius: 3, p: 2, pt: 1 } } }}
      marginThreshold={8}
    >
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 0.5, mx: -0.5 }}>
        {canEdit ? (
          <Tooltip title={t('cal.edit')}>
            <IconButton size="small" onClick={onEdit} aria-label={t('cal.edit')}>
              <CalendarIcon name="edit" size={20} />
            </IconButton>
          </Tooltip>
        ) : null}
        {canEdit ? (
          <Tooltip title={t('cal.delete')}>
            <IconButton size="small" onClick={onDelete} aria-label={t('cal.delete')}>
              <CalendarIcon name="delete" size={20} />
            </IconButton>
          </Tooltip>
        ) : null}
        <Tooltip title={t('cal.close')}>
          <IconButton size="small" onClick={onClose} aria-label={t('cal.close')}>
            <CalendarIcon name="close" size={20} />
          </IconButton>
        </Tooltip>
      </Box>
      <Box sx={{ display: 'flex', gap: 2, alignItems: 'flex-start', pb: 0.5 }}>
        <Box sx={{ width: 20, height: 20, mt: '6px', borderRadius: '4px', bgcolor: swatch.fill, flex: 'none' }} />
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="h6" component="h2" sx={{ wordBreak: 'break-word' }}>
            {occurrence.title || t('cal.noTitle')}
          </Typography>
          <Typography variant="body1" color="text.secondary">
            {fmt.dateTimeRange(occurrence.startMs, occurrence.endMs, occurrence.allDay, occurrence.startDay, occurrence.endDay)}
          </Typography>
          {occurrence.recurring ? (
            <Typography variant="body2" color="text.secondary">
              {t('cal.recurring')}
            </Typography>
          ) : null}
        </Box>
      </Box>
      {occurrence.location ? (
        <Row icon="location_on">
          <Typography variant="body1">{occurrence.location}</Typography>
        </Row>
      ) : null}
      {guests.length > 0 ? (
        <Row icon="group">
          {guests.map(([key, participant]) => (
            <Box key={key} sx={{ display: 'flex', justifyContent: 'space-between', gap: 1 }}>
              <Typography variant="body2" noWrap>
                {participant.name}
                {participant.roles.includes('owner') ? ` (${t('cal.organizer')})` : ''}
              </Typography>
              <Typography variant="body2" color="text.secondary" noWrap>
                {t(`cal.status.${participant.participationStatus}`)}
              </Typography>
            </Box>
          ))}
        </Row>
      ) : null}
      {links.length > 0 || slots.files || slots.mail || slots.chat ? (
        <Row icon="link">
          {kinds.map((kind) => {
            const custom = slots[kind === 'file' ? 'files' : kind === 'mail' ? 'mail' : 'chat']
            const own = links.filter(([, link]) => link.kind === kind)
            if (custom) return <Box key={kind}>{custom(event)}</Box>
            if (own.length === 0) return null
            return (
              <Box key={kind} sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap', py: 0.25 }}>
                {own.map(([key, link]) => (
                  <Chip key={key} size="small" variant="outlined" icon={<CalendarIcon name={LINK_ICONS[kind]} size={16} />} label={link.title} component="a" href={link.href} clickable />
                ))}
              </Box>
            )
          })}
        </Row>
      ) : null}
      <Row icon="calendar_month">
        <Typography variant="body2">{calendarName}</Typography>
      </Row>
      {occurrence.myStatus !== null && me !== undefined ? (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, pt: 1, mt: 1, borderTop: 1, borderColor: 'divider' }}>
          <Typography variant="body2" color="text.secondary" sx={{ flex: 1 }}>
            {t('cal.rsvp')}
          </Typography>
          <ToggleButtonGroup
            size="small"
            exclusive
            value={occurrence.myStatus}
            onChange={(_, value: ParticipationStatus | null) => {
              if (value) onRsvp(value)
            }}
            aria-label={t('cal.rsvp')}
          >
            <ToggleButton value="accepted">{t('cal.rsvp.yes')}</ToggleButton>
            <ToggleButton value="declined">{t('cal.rsvp.no')}</ToggleButton>
            <ToggleButton value="tentative">{t('cal.rsvp.maybe')}</ToggleButton>
          </ToggleButtonGroup>
        </Box>
      ) : null}
    </Popover>
  )
}
