import { useState } from 'react'
import { router } from '@inertiajs/react'
import Box from '@mui/material/Box'
import Tab from '@mui/material/Tab'
import Tabs from '@mui/material/Tabs'
import Typography from '@mui/material/Typography'
import type { ProjectReportView } from '@/types/api'
import { EmptyState } from '@/ui/EmptyState'
import { Select } from '@/ui/kit'
import { useLocale } from '@/i18n'
import { withParam } from '../model/nav'
import { useScope } from '../state/context'
import { BarChart, LineChart } from './Charts'
import { ClockIcon } from 'lucide-react'

type Report = 'burndown' | 'flow' | 'velocity' | 'throughput'

export function Reports({ report, url }: { report: ProjectReportView; url: string }) {
  const { t, config, project } = useScope()
  const locale = useLocale()
  const [tab, setTab] = useState<Report>(project.kind === 'scrum' ? 'burndown' : 'flow')
  const date = (at: number) => new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' }).format(new Date(at * 1000))
  const sprints = config.sprints.filter((sprint) => sprint.state !== 'planned')
  const sprintValue = new URL(url, 'http://local').searchParams.get('sprint') ?? ''
  const tabs: Report[] = [...(project.kind === 'scrum' ? (['burndown', 'velocity'] as const) : []), 'flow', 'throughput']
  const body = {
    burndown: report.burndown.length === 0 ? null : <LineChart labels={report.burndown.map((p) => date(p.at))} series={[{ name: t('prj.report.remaining'), color: 'var(--mui-palette-primary-main)', values: report.burndown.map((p) => p.remaining) }, { name: t('prj.report.ideal'), color: 'var(--mui-palette-text-secondary)', dashed: true, values: report.burndown.map((p) => p.ideal) }]} />,
    flow: report.flow.length === 0 ? null : <LineChart area labels={report.flow.map((p) => date(p.at))} series={[{ name: t('prj.cat.done'), color: '#188038', values: report.flow.map((p) => p.done) }, { name: t('prj.cat.progress'), color: '#1a73e8', values: report.flow.map((p) => p.done + p.progress) }, { name: t('prj.cat.todo'), color: '#9aa0a6', values: report.flow.map((p) => p.done + p.progress + p.todo) }]} />,
    velocity: report.velocity.length === 0 ? null : <BarChart labels={report.velocity.map((p) => p.sprint)} series={[{ name: t('prj.report.committed'), color: '#9aa0a6', values: report.velocity.map((p) => p.committed) }, { name: t('prj.report.completed'), color: '#188038', values: report.velocity.map((p) => p.completed) }]} />,
    throughput: report.throughput.length === 0 ? null : <BarChart labels={report.throughput.map((p) => date(p.at))} series={[{ name: t('prj.report.created'), color: '#d93025', values: report.throughput.map((p) => p.created) }, { name: t('prj.report.resolved'), color: '#188038', values: report.throughput.map((p) => p.resolved) }]} />,
  }[tab]
  return (
    <Box sx={{ p: 3, display: 'grid', gap: 2, maxWidth: 900 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
        <Tabs value={tab} onChange={(_event, next: Report) => setTab(next)} sx={{ flex: 1 }}>
          {tabs.map((id) => <Tab key={id} value={id} label={t(`prj.report.${id}`)} />)}
        </Tabs>
        {tab === 'burndown' ? <Select label={t('prj.field.sprint')} value={sprintValue} width={200} pill options={[{ value: '', label: t('prj.report.latest'), text: t('prj.report.latest') }, ...sprints.map((sprint) => ({ value: String(sprint.id), label: sprint.name, text: sprint.name }))]} onChange={(value) => router.visit(withParam(url, 'sprint', value || null), { preserveState: true })} /> : null}
      </Box>
      {body ?? <EmptyState icon={ClockIcon} title={t('prj.report.empty')} body={t('prj.report.emptyBody')} />}
      <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>{t(`prj.report.${tab}.hint`)}</Typography>
    </Box>
  )
}
