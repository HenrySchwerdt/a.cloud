import { IconButton } from '@/ui/Button'
import { ChoiceGroup, StatusChip, Surface } from '@/ui/kit'
import type { ReactNode } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useEnv } from '../state/env'
import type { Link, ParticipationStatus } from '../engine/model'
import type { Occurrence } from '../engine/occurrence'
import { swatchFor } from './palette'
import { Icon, type LucideIcon } from '@/ui/Icon'
import { CalendarDaysIcon, LinkIcon, MailIcon, MapPinIcon, MessageSquareIcon, PaperclipIcon, PencilIcon, Trash2Icon, UsersIcon, XIcon } from 'lucide-react'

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

const LINK_ICONS: Record<Link['kind'], LucideIcon> = { file: PaperclipIcon, mail: MailIcon, chat: MessageSquareIcon, other: LinkIcon }

function Row({ icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <Box sx={{ display: 'flex', gap: 2, alignItems: 'flex-start', py: 0.75 }}>
      <Box component="span" sx={{ display: 'inline-flex', flex: 'none', color: 'text.secondary', mt: '2px' }}><Icon icon={icon} size={20} /></Box>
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
    <Surface open position={anchor} onClose={onClose} width={448} padding={16} rounded label={occurrence.title || t('cal.noTitle')}>
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 0.5, mx: -0.5 }}>
        {canEdit && <IconButton small icon={PencilIcon} label={t('cal.edit')} onClick={onEdit} />}
        {canEdit && <IconButton small icon={Trash2Icon} label={t('cal.delete')} onClick={onDelete} />}
        <IconButton small icon={XIcon} label={t('cal.close')} onClick={onClose} />
      </Box>
      <Box sx={{ display: 'flex', gap: 2, alignItems: 'flex-start', pb: 0.5 }}>
        <Box sx={{ width: 20, height: 20, mt: '6px', borderRadius: 1, bgcolor: swatch.fill, flex: 'none' }} />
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
        <Row icon={MapPinIcon}>
          <Typography variant="body1">{occurrence.location}</Typography>
        </Row>
      ) : null}
      {guests.length > 0 ? (
        <Row icon={UsersIcon}>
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
        <Row icon={LinkIcon}>
          {kinds.map((kind) => {
            const custom = slots[kind === 'file' ? 'files' : kind === 'mail' ? 'mail' : 'chat']
            const own = links.filter(([, link]) => link.kind === kind)
            if (custom) return <Box key={kind}>{custom(event)}</Box>
            if (own.length === 0) return null
            return (
              <Box key={kind} sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap', py: 0.25 }}>
                {own.map(([key, link]) => (
                  <StatusChip key={key} outlined icon={<Icon icon={LINK_ICONS[kind]} size={16} />} label={link.title} href={link.href} />
                ))}
              </Box>
            )
          })}
        </Row>
      ) : null}
      <Row icon={CalendarDaysIcon}>
        <Typography variant="body2">{calendarName}</Typography>
      </Row>
      {occurrence.myStatus !== null && me !== undefined ? (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, pt: 1, mt: 1, borderTop: 1, borderColor: 'divider' }}>
          <Typography variant="body2" color="text.secondary" sx={{ flex: 1 }}>
            {t('cal.rsvp')}
          </Typography>
          <ChoiceGroup label={t('cal.rsvp')} value={occurrence.myStatus}
            options={[{ id: 'accepted', label: t('cal.rsvp.yes') }, { id: 'declined', label: t('cal.rsvp.no') }, { id: 'tentative', label: t('cal.rsvp.maybe') }]}
            onChange={(value) => { if (value === 'accepted' || value === 'declined' || value === 'tentative') onRsvp(value) }} />
        </Box>
      ) : null}
    </Surface>
  )
}
