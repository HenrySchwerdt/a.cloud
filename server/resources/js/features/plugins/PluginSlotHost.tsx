import type { PluginSlotView, PluginSlotsResponse } from '@/types/api'
import { call } from '@/http/client'
import { withQuery } from '@/http/url'
import { Frame } from '@/ui/Box'
import { ZoneGate } from '@/ui/ZoneGate'
import { useAsyncResult } from '@/ui/hooks/useAsyncResult'
import { DeclarativeSlot } from './renderers/DeclarativeSlot'
import { RemoteUiHost } from './renderers/RemoteUiHost'
import { SandboxedCanvas } from './renderers/SandboxedCanvas'

type Props = {
  target: string
  context?: Record<string, unknown>
}

export function PluginSlotHost({ target, context = {} }: Props) {
  const response = useAsyncResult<PluginSlotsResponse | null>(
    `slots:${target}`,
    () => call<PluginSlotsResponse>('get', withQuery('/plugins/slots', { target })),
    null,
    0,
  )
  const slots = response?.slots ?? []
  if (slots.length === 0) return null
  return (
    <div className="flex flex-col gap-3">
      {slots.map((slot) => (
        <SlotFrame key={`${slot.pluginId}:${slot.id}`} slot={slot} context={context} />
      ))}
    </div>
  )
}

export function SlotFrame({ slot, context = {} }: { slot: PluginSlotView; context?: Record<string, unknown> }) {
  return (
    <ZoneGate target={slot.pluginId} kind="plugin" title={slot.title} compact>
      <Frame tone="card" className="flex flex-col gap-2 p-3">
        <span className="text-xs font-semibold text-foreground">{slot.title}</span>
        {slot.mode === 'canvas' ? (
          <SandboxedCanvas pluginId={slot.pluginId} pluginVersion={slot.pluginVersion} entry={slot.entry} title={slot.title} />
        ) : slot.mode === 'remote-ui' ? (
          <RemoteUiHost pluginId={slot.pluginId} pluginVersion={slot.pluginVersion} entry={slot.entry} context={context} />
        ) : (
          <DeclarativeSlot pluginId={slot.pluginId} entry={slot.entry} context={context} />
        )}
      </Frame>
    </ZoneGate>
  )
}
