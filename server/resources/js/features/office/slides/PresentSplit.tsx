import { useT } from '@/i18n'
import { SplitButton } from '@/ui/kit'
import { OfficeIcon } from '../icons/OfficeIcon'

export function PresentSplit({ onPresent }: { onPresent: () => void }) {
  const t = useT()
  return <SplitButton icon={<OfficeIcon name="present_to_all" size={20} />} label={t('office.header.present')}
    menuLabel={t('office.header.presentMore')} onPress={onPresent}
    entries={[{ id: 'start', label: t('office.header.presentFrom'), onSelect: onPresent }]} />
}
