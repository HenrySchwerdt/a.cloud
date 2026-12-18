import { useT } from '@/i18n'
import { IconButton } from '@/ui/Button'
import { useIsPhone } from '@/ui/hooks/useMediaQuery'
import { toggleCompanion, useCompanionLast, useCompanionTab } from './companionState'
import { CreateMenu } from './CreateMenu'
import { Notifications } from './Notifications'
import { openOverlay } from './overlayState'
import { PanelRightIcon, SearchIcon } from 'lucide-react'

export function BarActions({ create }: { create: boolean }) {
  const t = useT()
  const phone = useIsPhone()
  const tab = useCompanionTab()
  const last = useCompanionLast()
  return (
    <>
      {phone ? <IconButton icon={SearchIcon} label={t('shell.search')} onClick={() => openOverlay('palette')} /> : null}
      {create ? <CreateMenu compact={phone} /> : null}
      <IconButton
        icon={PanelRightIcon}
        label={t('shell.companion.toggle')}
        aria-pressed={tab !== null}
        className={tab !== null ? 'bg-accent' : undefined}
        onClick={() => toggleCompanion(tab, last)}
      />
      <Notifications />
    </>
  )
}
