import { router, usePage } from '@inertiajs/react'
import type { AuditEventView, AuditPage, AuditSettings } from '@/types/api'
import { useFormat, useT, type Translator } from '@/i18n'
import { Button } from '@/ui/Button'
import { EmptyNote } from '@/ui/EmptyNote'
import { SelectField, TextField } from '@/ui/Fields'
import type { Signal } from '@/ui/theme/signal'
import { Card } from '@/ui/Card'
import { Page } from '@/ui/Page'
import { ROW_CLASS } from '@/ui/Toolbar'
import { useListKeys } from '@/ui/hooks/useListKeys'
import { TableCard } from '@/ui/TableCard'
import { StatusChip } from '@/ui/kit'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/ui/shadcn/table'
import { AUDIT_ACTIONS, PERIODS, isAuditAction } from './actions'
import { SearchIcon } from 'lucide-react'

type Props = { page: AuditPage; settings: AuditSettings }

const OUTCOME_SIGNALS: Record<string, Signal> = { ok: 'green', failed: 'red', denied: 'amber' }
const COLUMNS = ['audit.time', 'audit.event', 'audit.address', 'audit.result'] as const

function actionText(t: Translator, action: string): string {
  return isAuditAction(action) ? t(`audit.action.${action}`) : action
}

function sentenceOf(t: Translator, entry: AuditEventView): string {
  const actor = actorText(t, entry)
  const object = entry.objectLabel || entry.objectType
  switch (entry.action) {
    case 'share.create':
      return t('audit.sentence.share.create', { actor, object })
    case 'share.update':
      return t('audit.sentence.share.update', { actor, object })
    case 'share.delete':
      return t('audit.sentence.share.delete', { actor, object })
    case 'office.create':
      return t('audit.sentence.office.create', { actor, object })
    case 'admin.user.create':
      return t('audit.sentence.admin.user.create', { actor, object })
    case 'admin.user.delete':
      return t('audit.sentence.admin.user.delete', { actor, object })
    case 'admin.group.create':
      return t('audit.sentence.admin.group.create', { actor, object })
    case 'admin.group.delete':
      return t('audit.sentence.admin.group.delete', { actor, object })
    default:
      return object ? t('audit.sentence.generic', { actor, action: actionText(t, entry.action), object }) : t('audit.sentence.plain', { actor, action: actionText(t, entry.action) })
  }
}

function actorText(t: Translator, entry: AuditEventView): string {
  if (entry.actor !== 'unknown') return entry.actor
  const claimed = entry.details.claimedLogin
  return claimed ? t('audit.unknownClaimed', { login: claimed }) : t('audit.unknown')
}

function outcomeText(t: Translator, outcome: string): string {
  if (outcome === 'ok' || outcome === 'failed' || outcome === 'denied') return t(`audit.outcome.${outcome}`)
  return outcome
}

function filtersOf(url: string): { actor: string; action: string; q: string; period: string } {
  const params = new URL(url, 'http://local').searchParams
  const from = Number(params.get('from') ?? 0)
  const age = from > 0 ? Math.floor(Date.now() / 1000) - from : 0
  const period = PERIODS.filter((entry) => entry.seconds > 0 && age > 0 && age <= entry.seconds + 60).map((entry) => entry.id)[0] ?? 'any'
  return { actor: params.get('actor') ?? '', action: params.get('action') ?? '', q: params.get('q') ?? '', period }
}

function Row({ entry }: { entry: AuditEventView }) {
  const t = useT()
  const format = useFormat()
  return (
    <TableRow data-row tabIndex={-1} className={ROW_CLASS}>
      <TableCell className="text-muted-foreground">{format.dateTime(entry.at)}</TableCell>
      <TableCell className="whitespace-normal">{sentenceOf(t, entry)}</TableCell>
      <TableCell className="text-muted-foreground">{entry.ip}</TableCell>
      <TableCell>
        <StatusChip label={outcomeText(t, entry.outcome)} signal={OUTCOME_SIGNALS[entry.outcome] ?? 'gray'} />
      </TableCell>
    </TableRow>
  )
}

export function AuditView({ page, settings }: Props) {
  const t = useT()
  const url = usePage().url
  useListKeys('input[name=q]')
  const current = filtersOf(url)
  const last = page.events[page.events.length - 1]
  const query = (form: FormData, before?: number) => {
    const seconds = PERIODS.find((entry) => entry.id === form.get('period'))?.seconds ?? 0
    return {
      actor: String(form.get('actor') ?? ''),
      action: String(form.get('action') ?? ''),
      q: String(form.get('q') ?? ''),
      from: seconds > 0 ? Math.floor(Date.now() / 1000) - seconds : undefined,
      before,
    }
  }
  return (
    <Page title={t('audit.title')} lead={t('audit.lead')}>
      <form
        key={url}
        aria-label={t('audit.search')}
        onSubmit={(event) => {
          event.preventDefault()
          router.get('/admin/audit', query(new FormData(event.currentTarget)), { preserveState: true, replace: true })
        }}
        className="mb-4 grid items-end gap-2 md:grid-cols-[1fr_1.3fr_1fr_1.2fr_auto]"
      >
        <TextField name="actor" label={t('audit.person')} defaultValue={current.actor} />
        <SelectField name="action" label={t('audit.action')} defaultValue={current.action}>
          <option value="">{t('audit.allActions')}</option>
          {AUDIT_ACTIONS.map((action) => (
            <option key={action} value={action}>
              {t(`audit.action.${action}`)}
            </option>
          ))}
        </SelectField>
        <SelectField name="period" label={t('audit.period')} defaultValue={current.period}>
          {PERIODS.map((entry) => (
            <option key={entry.id} value={entry.id}>
              {t(`audit.period.${entry.id}`)}
            </option>
          ))}
        </SelectField>
        <TextField name="q" label={t('audit.text')} defaultValue={current.q} />
        <Button type="submit" variant="filled" icon={SearchIcon}>
          {t('audit.search')}
        </Button>
      </form>
      {page.events.length === 0 ? (
        <EmptyNote title={t('audit.none')} />
      ) : (
        <TableCard>
          <Table aria-label={t('audit.title')}>
            <TableHeader>
              <TableRow>
                {COLUMNS.map((key) => (
                  <TableHead key={key}>{t(key)}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {page.events.map((entry) => (
                <Row key={entry.id} entry={entry} />
              ))}
            </TableBody>
          </Table>
        </TableCard>
      )}
      {page.hasMore && last ? (
        <div className="mt-3">
          <Button variant="outlined" onClick={() => router.get('/admin/audit', { ...query(new FormData(), last.id), actor: current.actor, action: current.action, q: current.q }, { preserveState: true })}>
            {t('audit.older')}
          </Button>
        </div>
      ) : null}
      <Card title={t('audit.retentionTitle')} description={t('audit.retentionBody')} className="mt-6 max-w-140">
        <TextField
          label={t('audit.retentionDays')}
          type="number"
          defaultValue={settings.retentionDays}
          onBlur={(event) => router.put('/admin/audit/settings', { retentionDays: Number(event.target.value) }, { preserveScroll: true })}
        />
      </Card>
    </Page>
  )
}
