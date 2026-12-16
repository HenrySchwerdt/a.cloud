import { usePage } from '@inertiajs/react'
import Box from '@mui/material/Box'
import type { IssueRowView } from '@/types/api'
import { SearchField, ToggleChip } from '@/ui/kit'
import { useProjectsT } from '../messages'

export type Quick = { mine: boolean; recent: boolean; text: string }

const DAY = 86_400

export function applyQuick(issues: IssueRowView[], quick: Quick, me: number, now = Date.now() / 1000): IssueRowView[] {
  const text = quick.text.trim().toLowerCase()
  return issues.filter(
    (issue) =>
      (!quick.mine || issue.assigneeId === me) &&
      (!quick.recent || issue.updatedAt > now - DAY) &&
      (text === '' || issue.summary.toLowerCase().includes(text) || issue.key.toLowerCase().includes(text)),
  )
}

export function useMe(): number {
  return usePage().props.me?.id ?? 0
}

export function QuickFilters({ value, onChange }: { value: Quick; onChange: (next: Quick) => void }) {
  const t = useProjectsT()
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flex: 'none' }}>
      <Box sx={{ width: 220, flex: 'none' }}>
        <SearchField
          label={t('prj.filter.text')}
          placeholder={t('prj.filter.text')}
          value={value.text}
          onChange={(text) => onChange({ ...value, text })}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.preventDefault()
              event.currentTarget.blur()
            }
          }}
          inputProps={{ 'aria-keyshortcuts': '/' }}
        />
      </Box>
      <ToggleChip label={t('prj.filter.mine')} pressed={value.mine} onChange={(mine) => onChange({ ...value, mine })} />
      <ToggleChip label={t('prj.filter.recent')} pressed={value.recent} onChange={(recent) => onChange({ ...value, recent })} />
    </Box>
  )
}
