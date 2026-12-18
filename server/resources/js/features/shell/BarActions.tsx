import { useT } from '@/i18n'
import { IconButton } from '@/ui/Button'
import { useIsPhone } from '@/ui/hooks/useMediaQuery'
import { CreateMenu } from './CreateMenu'
import { Notifications } from './Notifications'
import { openOverlay } from './overlayState'
import { SearchIcon } from 'lucide-react'

export function BarActions() {
  const t = useT()
  const phone = useIsPhone()
  return (
    <>
      <IconButton icon={SearchIcon} label={t('shell.search')} onClick={() => openOverlay('palette')} />
      <CreateMenu compact={phone} />
      <Notifications />
    </>
  )
}
