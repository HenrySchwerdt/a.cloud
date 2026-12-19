import { useRef } from 'react'
import { router } from '@inertiajs/react'
import type { PluginActionResponse } from '@/types/api'
import { call } from '@/http/client'
import { Frame } from '@/ui/Box'
import { useCanvasBridge } from '@/ui/hooks/usePluginBridge'
import { notify } from '@/ui/hooks/snackbar'

type Props = {
  pluginId: string
  pluginVersion: string
  entry: string
  title: string
  heightClass?: string
}

export function SandboxedCanvas({ pluginId, pluginVersion, entry, title, heightClass = 'h-96' }: Props) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null)
  const cleanEntry = entry.replace(/^\/+/, '')
  const src = `/plugin-assets/${pluginId}/${pluginVersion}/${cleanEntry}`
  const { pushTheme } = useCanvasBridge(
    iframeRef,
    (action, payload) => call<PluginActionResponse>('post', `/plugins/${pluginId}/action`, { action, payload }),
    (href) => router.visit(href),
    (message) => notify(message),
  )

  return (
    <Frame tone="card" className="overflow-hidden">
      <iframe
        ref={iframeRef}
        src={src}
        title={title}
        sandbox="allow-scripts"
        referrerPolicy="no-referrer"
        onLoad={pushTheme}
        className={`w-full border-0 bg-background ${heightClass}`}
      />
    </Frame>
  )
}
