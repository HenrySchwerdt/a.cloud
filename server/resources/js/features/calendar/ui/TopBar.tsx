import { createPortal } from 'react-dom'
import Typography from '@mui/material/Typography'
import { Button, IconButton } from '@/ui/Button'
import { Menu } from '@/ui/Menu'
import { Select } from '@/ui/kit/Select'
import { ToolbarButton } from '@/ui/kit/ToolbarButton'
import { BAR_SLOT, useSlot } from '@/ui/hooks/slot'
import { useIsPhone } from '@/ui/hooks/useMediaQuery'
import { useEnv } from '../state/env'
import { VIEW_ORDER, type ViewKind } from '../state/range'
import { Icon } from '@/ui/Icon'
import { CalendarCheckIcon, ChevronLeftIcon, ChevronRightIcon, KeyboardIcon, Redo2Icon, SettingsIcon, Undo2Icon } from 'lucide-react'

type Props = {
  hidden: boolean
  title: string
  view: ViewKind
  canUndo: boolean
  canRedo: boolean
  secondZone: string | null
  zones: readonly string[]
  onView: (view: ViewKind) => void
  onPrev: () => void
  onNext: () => void
  onToday: () => void
  onUndo: () => void
  onRedo: () => void
  onSecondZone: (zone: string | null) => void
  onShortcuts: () => void
}

export function TopBar(props: Props) {
  const { t } = useEnv()
  const phone = useIsPhone()
  const slot = useSlot(BAR_SLOT)
  if (!slot || props.hidden) return null
  return createPortal(
    <>
        {phone ? null : <Button variant="neutral" onClick={props.onToday}>{t('cal.today')}</Button>}
        <IconButton icon={ChevronLeftIcon} label={t('cal.previous')} onClick={props.onPrev} />
        <IconButton icon={ChevronRightIcon} label={t('cal.next')} onClick={props.onNext} />
        <Typography component="h1" variant="h6" noWrap sx={{ ml: { xs: 0.5, md: 1.5 }, flex: 1 }} aria-live="polite">
          {props.title}
        </Typography>
        {phone ? (
          <ToolbarButton icon={<Icon icon={CalendarCheckIcon} />} label={t('cal.today')} onClick={props.onToday} />
        ) : (
          <>
            <IconButton icon={Undo2Icon} label={`${t('cal.undo')} (Ctrl+Z)`} disabled={!props.canUndo} onClick={props.onUndo} />
            <ToolbarButton icon={<Icon icon={Redo2Icon} />} label={t('cal.redo')} shortcut="Ctrl+Shift+Z" disabled={!props.canRedo} onClick={props.onRedo} />
          </>
        )}
        <Select
          pill
          label={t('cal.view.label')}
          value={props.view}
          options={VIEW_ORDER.map((view) => ({ value: view, label: t(`cal.view.${view}`) }))}
          onChange={props.onView}
          width={phone ? 80 : 112}
        />
        <Menu
          align="end"
          trigger={<IconButton icon={SettingsIcon} label={t('cal.settings')} tipAlign="end" />}
          entries={[
            { id: 'shortcuts', label: t('cal.shortcuts'), icon: <Icon icon={KeyboardIcon} size={20} />, onSelect: props.onShortcuts },
            { kind: 'separator', id: 'separator' },
            { kind: 'heading', id: 'zone', label: t('cal.zone.second') },
            ...[null, ...props.zones].map((zone) => ({
              id: zone ?? 'none',
              label: zone ?? t('cal.zone.none'),
              checked: props.secondZone === zone,
              onSelect: () => props.onSecondZone(zone),
            })),
          ]}
        />
    </>,
    slot,
  )
}
