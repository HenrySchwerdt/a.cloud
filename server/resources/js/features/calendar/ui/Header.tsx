import { Button, IconButton } from '@/ui/Button'
import { Menu } from '@/ui/Menu'
import { SegmentedControl } from '@/ui/SegmentedControl'
import { Select } from '@/ui/kit/Select'
import { useIsTablet } from '@/ui/hooks/useMediaQuery'
import { useEnv } from '../state/env'
import { VIEW_ORDER, type ViewKind } from '../state/range'
import { ChevronLeftIcon, ChevronRightIcon, KeyboardIcon, PlusIcon, Redo2Icon, SettingsIcon, Undo2Icon } from 'lucide-react'

type Props = {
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
  onCreate: () => void
  onSecondZone: (zone: string | null) => void
  onShortcuts: () => void
  onSettings: () => void
}

const VIEW_KEYS: Partial<Record<ViewKind, string>> = { day: 'd', '4days': '4', week: 'w', workweek: '5', month: 'm', year: 'y', agenda: 'a' }

export function Header(props: Props) {
  const { t } = useEnv()
  const compact = useIsTablet()
  const views = VIEW_ORDER.map((view) => ({ id: view, label: t(`cal.view.${view}`), shortcut: VIEW_KEYS[view] }))
  return (
    <header className="flex h-toolbar shrink-0 items-center gap-2 border-b border-border bg-background px-6">
      <h1 className="min-w-0 truncate text-base font-semibold" aria-live="polite">
        {props.title}
      </h1>
      <div className="flex shrink-0 items-center gap-0.5">
        <IconButton small icon={ChevronLeftIcon} label={t('cal.previous')} onClick={props.onPrev} />
        <Button variant="neutral" compact onClick={props.onToday}>
          {t('cal.today')}
        </Button>
        <IconButton small icon={ChevronRightIcon} label={t('cal.next')} onClick={props.onNext} />
      </div>
      <div className="ml-auto flex shrink-0 items-center gap-2">
        {compact ? null : (
          <div className="flex items-center">
            <IconButton small icon={Undo2Icon} label={`${t('cal.undo')} (Ctrl+Z)`} disabled={!props.canUndo} onClick={props.onUndo} />
            <IconButton small icon={Redo2Icon} label={`${t('cal.redo')} (Ctrl+Shift+Z)`} disabled={!props.canRedo} onClick={props.onRedo} />
          </div>
        )}
        {compact ? (
          <Select label={t('cal.view.label')} value={props.view} options={VIEW_ORDER.map((view) => ({ value: view, label: t(`cal.view.${view}`) }))} onChange={props.onView} width={96} />
        ) : (
          <SegmentedControl
            label={t('cal.view.label')}
            value={props.view}
            items={views}
            onChange={(id) => {
              const next = VIEW_ORDER.find((view) => view === id)
              if (next) props.onView(next)
            }}
          />
        )}
        <Menu
          align="end"
          trigger={<IconButton small icon={SettingsIcon} label={t('cal.settings')} tipAlign="end" />}
          entries={[
            { id: 'settings', label: t('cal.settings.open'), icon: SettingsIcon, onSelect: props.onSettings },
            { id: 'shortcuts', label: t('cal.shortcuts'), icon: KeyboardIcon, onSelect: props.onShortcuts },
            { kind: 'separator', id: 'separator' },
            { kind: 'heading', id: 'zone', label: t('cal.zone.second') },
            ...[null, ...props.zones].map((zone) => ({ id: zone ?? 'none', label: zone ?? t('cal.zone.none'), checked: props.secondZone === zone, onSelect: () => props.onSecondZone(zone) })),
          ]}
        />
        {compact ? null : (
          <Button variant="filled" icon={PlusIcon} onClick={props.onCreate}>
            {t('cal.create')}
          </Button>
        )}
      </div>
    </header>
  )
}
