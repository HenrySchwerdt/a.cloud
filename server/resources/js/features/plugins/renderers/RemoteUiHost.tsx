import type { PluginActionResponse } from '@/types/api'
import { call } from '@/http/client'
import { useT } from '@/i18n'
import { Callout } from '@/ui/Callout'
import { Skeleton } from '@/ui/Skeleton'
import { useRemoteUiWorker } from '@/ui/hooks/usePluginBridge'
import { DeclarativeTree } from './DeclarativeTree'

type Props = {
  pluginId: string
  pluginVersion: string
  entry: string
  context: Record<string, unknown>
}

export function RemoteUiHost({ pluginId, pluginVersion, entry, context }: Props) {
  const t = useT()
  const cleanEntry = entry.replace(/^\/+/, '')
  const scriptUrl = cleanEntry ? `/plugin-assets/${pluginId}/${pluginVersion}/${cleanEntry}` : null
  const { nodes, busy, error, sendEvent } = useRemoteUiWorker(scriptUrl, context, (action, payload) =>
    call<PluginActionResponse>('post', `/plugins/${pluginId}/action`, { action, payload }),
  )

  if (error) return <Callout tone="warning">{error}</Callout>
  if (busy && nodes.length === 0) return <Skeleton className="h-20" />
  if (nodes.length === 0) return <p className="text-xs text-muted-foreground">{t('shell.plugins.empty')}</p>
  return <DeclarativeTree nodes={nodes} busy={busy} onAction={sendEvent} />
}
