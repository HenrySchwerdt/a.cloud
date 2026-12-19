import { Head } from '@inertiajs/react'
import type { ReactNode } from 'react'
import type { PluginCatalogItemView } from '@/types/api'
import SuiteLayout from '@/layouts/SuiteLayout'
import { PluginAppPage } from '@/features/plugins'

export default function App({ plugin, path }: { plugin: PluginCatalogItemView; path: string }) {
  return (
    <>
      <Head title={plugin.name} />
      <PluginAppPage plugin={plugin} path={path} />
    </>
  )
}

App.layout = (page: ReactNode) => <SuiteLayout>{page}</SuiteLayout>
