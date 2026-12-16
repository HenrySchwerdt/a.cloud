import type { ReactNode } from 'react'
import { IconButton } from '@/ui/Button'
import { copyText } from '@/ui/hooks/clipboard'
import { notify } from '@/ui/hooks/snackbar'
import { Property } from '@/ui/kit'
import { cn } from '@/ui/shadcn/utils'
import { useContactsT } from '../messages'
import { CopyIcon } from 'lucide-react'

type Props = { label: string; hint?: string; href?: string; copy?: string; multiline?: boolean; children: ReactNode }

export function DetailRow({ label, hint, href, copy, multiline, children }: Props) {
  const t = useContactsT()
  const external = href?.startsWith('http')
  const text = cn('min-w-0 text-sm break-words', multiline && 'whitespace-pre-wrap')
  return (
    <Property label={label}>
      <div className="group/value flex min-h-control w-full items-center gap-2 py-1">
        {href ? (
          <a href={href} target={external ? '_blank' : undefined} rel={external ? 'noopener noreferrer' : undefined} className={cn(text, 'text-foreground no-underline hover:underline')}>
            {children}
          </a>
        ) : (
          <span className={text}>{children}</span>
        )}
        {hint ? <span className="shrink-0 text-xs text-subtle">{hint}</span> : null}
        {copy ? (
          <span className="ml-auto md:opacity-0 md:group-focus-within/value:opacity-100 md:group-hover/value:opacity-100">
            <IconButton small icon={CopyIcon} label={t('con.copy')} onClick={() => void copyText(copy).then((done) => notify(done ? t('con.copied') : t('con.copyFailed')))} />
          </span>
        ) : null}
      </div>
    </Property>
  )
}
