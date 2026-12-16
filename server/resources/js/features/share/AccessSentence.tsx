import { usePage } from '@inertiajs/react'
import type { FileEntry, ShareView } from '@/types/api'
import { httpApi } from '@/http/client'
import { useFormat, useT } from '@/i18n'
import { Icon } from '@/ui/Icon'
import { useAsyncResult } from '@/ui/hooks/useAsyncResult'
import { cn } from '@/ui/shadcn/utils'
import { accessSummary } from './accessSummary'
import { GlobeIcon, LockIcon, UsersIcon } from 'lucide-react'

const none: ShareView[] = []

export function AccessSentence({ entry }: { entry: FileEntry }) {
  const t = useT()
  const format = useFormat()
  const me = usePage().props.me
  const shares = useAsyncResult(String(entry.id), (id) => httpApi.shares(Number(id)), none, 0)
  const open = shares.some((share) => share.grantee.kind === 'link')
  return (
    <div role="status" className={cn('flex items-center gap-3 rounded-md border bg-background px-3 py-2', open ? 'border-primary' : 'border-border')}>
      <Icon icon={open ? GlobeIcon : shares.length > 0 ? UsersIcon : LockIcon} size={20} />
      <div className="min-w-0">
        <p className="text-sm font-semibold">{t('share.summary.title')}</p>
        <p className="text-sm text-muted-foreground">{accessSummary(entry.owner, entry.owner.id === me?.id, shares, t, format)}</p>
      </div>
    </div>
  )
}
