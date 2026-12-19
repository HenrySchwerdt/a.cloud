import { Head } from '@inertiajs/react'
import type { PluginCatalogItemView } from '@/types/api'
import { PluginPublicPage } from '@/features/plugins'

export default function Public({ plugin, path, data }: { plugin: PluginCatalogItemView; path: string; data: unknown }) {
  return (
    <>
      <Head title={plugin.name} />
      <PluginPublicPage plugin={plugin} path={path} data={data} />
    </>
  )
}
