import { useReducer, useRef } from 'react'
import { router } from '@inertiajs/react'
import { DownloadIcon, PlusIcon, Settings2Icon, Trash2Icon, UploadIcon } from 'lucide-react'
import type { PluginCatalogItemView, PluginDetailView, PluginRegistryView, PluginStoreView } from '@/types/api'
import { call } from '@/http/client'
import { sendBinary } from '@/http/xsrf'
import { useT } from '@/i18n'
import { Frame } from '@/ui/Box'
import { Button } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { Switch, TextField } from '@/ui/Fields'
import { FilePicker } from '@/ui/FilePicker'
import { Page } from '@/ui/Page'
import { PanelTabs } from '@/ui/PanelTabs'
import { StatusChip } from '@/ui/kit'
import { notify, notifyError } from '@/ui/hooks/snackbar'
import { PluginConfigDialog } from './PluginConfigDialog'

type Tab = 'installed' | 'catalog' | 'registries'

type State = {
  tab: Tab
  installed: PluginCatalogItemView[]
  catalog: PluginCatalogItemView[]
  registries: PluginRegistryView[]
  editing: PluginDetailView | null
  uploading: boolean
  busyId: string | null
  regName: string
  regUrl: string
  regKey: string
  savingReg: boolean
}

function initial(store: PluginStoreView): State {
  return {
    tab: 'installed',
    installed: store.installed,
    catalog: store.catalog,
    registries: store.registries,
    editing: null,
    uploading: false,
    busyId: null,
    regName: '',
    regUrl: '',
    regKey: '',
    savingReg: false,
  }
}

function merge(state: State, patch: Partial<State>): State {
  return { ...state, ...patch }
}

export function ShopPage({ store }: { store: PluginStoreView }) {
  const t = useT()
  const [state, patch] = useReducer(merge, store, initial)
  const fileRef = useRef<HTMLInputElement>(null)

  const refresh = () => router.reload({ only: ['store'] })

  const openConfig = async (pluginId: string) => {
    patch({ busyId: pluginId })
    try {
      const detail = await call<PluginDetailView>('get', `/admin/store/${encodeURIComponent(pluginId)}`)
      patch({ busyId: null, editing: detail })
    } catch {
      patch({ busyId: null })
      notifyError(t('admin.store.loadFailed'))
    }
  }

  const onUpload = async (file: File | undefined) => {
    if (!file) return
    patch({ uploading: true })
    try {
      const added = await sendBinary<PluginCatalogItemView>('/admin/store/upload', file)
      patch({
        uploading: false,
        installed: [...state.installed.filter((p) => p.id !== added.id), added],
      })
      notify(t('admin.store.uploaded', { name: added.name }))
    } catch {
      patch({ uploading: false })
      notifyError(t('admin.store.uploadFailed'))
    }
  }

  const toggle = async (item: PluginCatalogItemView, enabled: boolean) => {
    if (item.builtin) return
    patch({ busyId: item.id })
    try {
      const updated = await call<PluginCatalogItemView>('put', `/admin/plugins/${encodeURIComponent(item.id)}/enabled`, { enabled })
      patch({
        busyId: null,
        installed: state.installed.map((p) => (p.id === item.id ? updated : p)),
      })
    } catch {
      patch({ busyId: null })
      notifyError(t('admin.store.saveFailed'))
    }
  }

  const remove = async (item: PluginCatalogItemView) => {
    patch({ busyId: item.id })
    try {
      await call('delete', `/admin/plugins/${encodeURIComponent(item.id)}`)
      patch({
        busyId: null,
        installed: state.installed.filter((p) => p.id !== item.id),
      })
      notify(t('admin.store.removed', { name: item.name }))
    } catch {
      patch({ busyId: null })
      notifyError(t('admin.store.saveFailed'))
    }
  }

  const installFromCatalog = async (item: PluginCatalogItemView) => {
    patch({ busyId: item.id })
    try {
      const installed = await call<PluginCatalogItemView>('post', `/admin/store/${encodeURIComponent(item.id)}/install`, {
        registryId: item.registryId,
        minZoneId: item.minZone,
        grantedScopes: item.scopes,
      })
      patch({
        busyId: null,
        installed: [...state.installed.filter((p) => p.id !== installed.id), installed],
      })
      notify(t('admin.store.installedOk', { name: installed.name }))
    } catch {
      patch({ busyId: null })
      notifyError(t('admin.store.installFailed'))
    }
  }

  const addRegistry = async () => {
    if (!state.regName.trim() || !state.regUrl.trim()) return
    patch({ savingReg: true })
    try {
      const created = await call<PluginRegistryView>('post', '/admin/store/registries', {
        name: state.regName.trim(),
        url: state.regUrl.trim(),
        publicKeyEd25519: state.regKey.trim() || null,
      })
      patch({
        savingReg: false,
        regName: '',
        regUrl: '',
        regKey: '',
        registries: [...state.registries.filter((r) => r.id !== created.id), created],
      })
      notify(t('admin.store.registryAdded'))
    } catch {
      patch({ savingReg: false })
      notifyError(t('admin.store.saveFailed'))
    }
  }

  return (
    <Page
      title={t('admin.store.title')}
      lead={t('admin.store.lead')}
      actions={
        <>
          <FilePicker ref={fileRef} accept=".acpkg" onFiles={(files) => void onUpload(files[0])} />
          <Button variant="filled" icon={UploadIcon} disabled={state.uploading} onClick={() => fileRef.current?.click()}>
            {t('admin.store.upload')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        <PanelTabs
          value={state.tab}
          onChange={(next) => {
            if (next === 'installed' || next === 'catalog' || next === 'registries') {
              patch({ tab: next })
            }
          }}
          tabs={[
            { id: 'installed', label: `${t('admin.store.tab.installed')} (${state.installed.length})` },
            { id: 'catalog', label: `${t('admin.store.tab.catalog')} (${state.catalog.length})` },
            { id: 'registries', label: `${t('admin.store.tab.registries')} (${state.registries.length})` },
          ]}
        />

        {state.tab === 'installed' ? (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {state.installed.map((item) => (
              <Card key={item.id} title={item.name} description={item.description}>
                <div className="flex flex-col gap-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <StatusChip tone={item.enabled ? 'success' : 'neutral'} label={`v${item.version}`} />
                    <StatusChip tone="neutral" label={item.runtime} />
                    <StatusChip tone="neutral" label={`${t('admin.network.minZone')}: ${item.minZone}`} />
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    {item.builtin ? (
                      <StatusChip tone="neutral" label={t('admin.store.builtin')} />
                    ) : (
                      <Switch
                        label={t('admin.sso.enabled')}
                        checked={item.enabled}
                        disabled={state.busyId === item.id}
                        onChange={(enabled) => void toggle(item, enabled)}
                      />
                    )}
                    {!item.builtin ? (
                      <div className="flex items-center gap-1.5">
                        <Button variant="outlined" compact icon={Settings2Icon} disabled={state.busyId === item.id} onClick={() => void openConfig(item.id)}>
                          {t('admin.store.configure')}
                        </Button>
                        <Button variant="text" compact icon={Trash2Icon} disabled={state.busyId === item.id} onClick={() => void remove(item)}>
                          {t('admin.sso.delete')}
                        </Button>
                      </div>
                    ) : null}
                  </div>
                </div>
              </Card>
            ))}
          </div>
        ) : null}

        {state.tab === 'catalog' ? (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {state.catalog.length === 0 ? (
              <Card title={t('admin.store.catalogEmpty')} description={t('admin.store.catalogEmptyBody')} />
            ) : (
              state.catalog.map((item) => (
                <Card key={`${item.registryId ?? ''}:${item.id}`} title={item.name} description={item.description}>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      <StatusChip tone="neutral" label={`v${item.version}`} />
                      <StatusChip tone="neutral" label={item.minZone} />
                    </div>
                    <Button
                      variant="filled"
                      compact
                      icon={DownloadIcon}
                      disabled={state.busyId === item.id}
                      onClick={() => void installFromCatalog(item)}
                    >
                      {t('admin.store.install')}
                    </Button>
                  </div>
                </Card>
              ))
            )}
          </div>
        ) : null}

        {state.tab === 'registries' ? (
          <Card title={t('admin.store.registries')} description={t('admin.store.registriesBody')}>
            <div className="flex flex-col gap-4">
              {state.registries.map((reg) => (
                <Frame key={reg.id} className="p-3">
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <div className="min-w-0">
                      <p className="font-medium text-foreground">{reg.name}</p>
                      <p className="truncate text-xs text-muted-foreground">{reg.url}</p>
                    </div>
                    <StatusChip tone="neutral" label={`${reg.pluginCount}`} />
                  </div>
                </Frame>
              ))}
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <TextField label={t('admin.store.registryName')} value={state.regName} onChange={(event) => patch({ regName: event.target.value })} />
                <TextField label={t('admin.store.registryUrl')} value={state.regUrl} onChange={(event) => patch({ regUrl: event.target.value })} />
                <TextField label={t('admin.store.registryKey')} value={state.regKey} onChange={(event) => patch({ regKey: event.target.value })} />
              </div>
              <div className="flex justify-end">
                <Button variant="filled" icon={PlusIcon} disabled={state.savingReg} onClick={addRegistry}>
                  {t('admin.store.addRegistry')}
                </Button>
              </div>
            </div>
          </Card>
        ) : null}
      </div>

      {state.editing ? (
        <PluginConfigDialog
          key={state.editing.plugin.id}
          detail={state.editing}
          onClose={() => patch({ editing: null })}
          onSaved={refresh}
        />
      ) : null}
    </Page>
  )
}
