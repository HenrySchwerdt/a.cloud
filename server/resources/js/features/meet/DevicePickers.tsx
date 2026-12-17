import type { ReactNode } from 'react'
import type { DeviceLists, DeviceOption, MediaChoice } from '@/ui/hooks/useMediaPreview'
import { Select } from '@/ui/kit'
import { useMeetT } from './messages'

type Props = { devices: DeviceLists; choice: MediaChoice; onChange: (next: MediaChoice) => void; stacked?: boolean }

function options(list: DeviceOption[], fallback: string) {
  return [{ value: '', label: fallback }, ...list.map((device) => ({ value: device.id, label: device.label }))]
}

function Labelled({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      {children}
    </div>
  )
}

export function DevicePickers({ devices, choice, onChange }: Props) {
  const t = useMeetT()
  const fallback = t('meet.devices.default')
  return (
    <div className="mt-3 grid gap-3 sm:grid-cols-3">
      <Labelled label={t('meet.devices.microphone')}>
        <Select field width={190} label={t('meet.devices.microphone')} value={choice.micId} options={options(devices.microphones, fallback)} onChange={(micId) => onChange({ ...choice, micId })} />
      </Labelled>
      <Labelled label={t('meet.devices.camera')}>
        <Select field width={190} label={t('meet.devices.camera')} value={choice.camId} options={options(devices.cameras, fallback)} onChange={(camId) => onChange({ ...choice, camId })} />
      </Labelled>
      {devices.speakers.length > 0 ? (
        <Labelled label={t('meet.devices.speaker')}>
          <Select field width={190} label={t('meet.devices.speaker')} value={choice.speakerId} options={options(devices.speakers, fallback)} onChange={(speakerId) => onChange({ ...choice, speakerId })} />
        </Labelled>
      ) : null}
    </div>
  )
}
