import { useState } from 'react'
import { useT } from '@/i18n'
import { Page } from '@/ui/Page'
import { SegmentedControl } from '@/ui/SegmentedControl'
import { CanDo } from './CanDo'
import type { Data } from './model'
import { RolesPanel } from './RolesPanel'
import { RulesPanel } from './RulesPanel'
import { WhatCan } from './WhatCan'
import { WhoCan } from './WhoCan'

type Tab = 'rules' | 'roles' | 'explain'

export function PermissionsView(props: Data) {
  const t = useT()
  const [tab, setTab] = useState<Tab>('rules')
  const [highlight, setHighlight] = useState<number | null>(null)
  const showRule = (id: number) => {
    setHighlight(id)
    setTab('rules')
  }
  return (
    <Page title={t('admin.permissions.title')} lead={t('admin.permissions.lead')}>
      <div className="mb-4">
        <SegmentedControl
          label={t('admin.permissions.tabs')}
          value={tab}
          onChange={setTab}
          items={[
            { id: 'rules', label: t('admin.permissions.tab.rules') },
            { id: 'roles', label: t('admin.permissions.tab.roles') },
            { id: 'explain', label: t('admin.permissions.tab.explain') },
          ]}
        />
      </div>
      {tab === 'rules' ? <RulesPanel data={props} highlight={highlight} /> : null}
      {tab === 'roles' ? <RolesPanel catalogue={props.catalogue} /> : null}
      {tab === 'explain' ? (
        <div className="grid gap-4">
          <p className="text-sm text-muted-foreground">{t('admin.permissions.explain.lead')}</p>
          <CanDo data={props} onRule={showRule} />
          <WhoCan data={props} onRule={showRule} />
          <WhatCan data={props} />
        </div>
      ) : null}
    </Page>
  )
}
