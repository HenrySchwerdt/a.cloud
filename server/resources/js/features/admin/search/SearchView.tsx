import type { SearchSettings } from '@/types/api'
import { useT } from '@/i18n'
import { Callout } from '@/ui/Callout'
import { Page } from '@/ui/Page'
import { BackfillCard } from './BackfillCard'
import { BacklogCard } from './BacklogCard'
import { EmbeddingsCard } from './EmbeddingsCard'

export function SearchView({ settings }: { settings: SearchSettings }) {
  const t = useT()
  return (
    <Page title={t('admin.search.pageTitle')} lead={t('admin.search.lead')}>
      <div className="grid max-w-180 gap-4">
        <Callout title={t('admin.search.whatTitle')}>{t('admin.search.whatBody')}</Callout>
        <EmbeddingsCard key={JSON.stringify(settings.embeddings)} settings={settings} />
        <BackfillCard backfill={settings.backfill} />
        <BacklogCard backlog={settings.backlog} />
      </div>
    </Page>
  )
}
