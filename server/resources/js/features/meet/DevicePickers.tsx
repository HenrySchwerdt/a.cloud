import type { DeviceLists, DeviceOption, MediaChoice } from '@/ui/hooks/useMediaPreview'
import { Select } from '@/ui/kit'
import { useMeetT } from './messages'
import styles from './meet.module.css'

type Props = { devices: DeviceLists; choice: MediaChoice; onChange: (next: MediaChoice) => void; stacked?: boolean }

function options(list: DeviceOption[], fallback: string) {
  return [{ value: '', label: fallback }, ...list.map((device) => ({ value: device.id, label: device.label }))]
}

export function DevicePickers({ devices, choice, onChange }: Props) {
  const t = useMeetT()
  const fallback = t('meet.devices.default')
  return (
    <div className={styles.devices}>
      <Select field width={220} label={t('meet.devices.microphone')} value={choice.micId} options={options(devices.microphones, fallback)} onChange={(micId) => onChange({ ...choice, micId })} />
      <Select field width={220} label={t('meet.devices.camera')} value={choice.camId} options={options(devices.cameras, fallback)} onChange={(camId) => onChange({ ...choice, camId })} />
      {devices.speakers.length > 0 ? (
        <Select field width={220} label={t('meet.devices.speaker')} value={choice.speakerId} options={options(devices.speakers, fallback)} onChange={(speakerId) => onChange({ ...choice, speakerId })} />
      ) : null}
    </div>
  )
}
