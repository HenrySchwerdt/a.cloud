import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import type { ContactView } from '@/types/api'
import { copyText } from '@/ui/hooks/clipboard'
import { notify } from '@/ui/hooks/snackbar'
import Link from '@mui/material/Link'
import { Pressable } from '@/ui/kit'
import { useContactsT } from '../messages'
import { telHref } from '../model/display'
import { Icon, type LucideIcon } from '@/ui/Icon'
import { CopyIcon, MailIcon, PhoneIcon } from 'lucide-react'

type Item = { icon: LucideIcon; label: string; href?: string; onClick?: () => void }

const quickSx = { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0.75, width: 76, py: 0.5, borderRadius: 2, textDecoration: 'none', color: 'inherit', cursor: 'pointer', '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main' }, '&:hover .quick-disc': { filter: 'brightness(0.96)' } } as const

function QuickAction({ icon, label, href, onClick }: Item) {
  const body = (
    <>
      <Box className="quick-disc" sx={{ width: 40, height: 40, borderRadius: 2, display: 'grid', placeItems: 'center', border: '1px solid', borderColor: 'divider', color: 'primary.main' }}>
        <Icon icon={icon} size={22} />
      </Box>
      <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>{label}</Typography>
    </>
  )
  if (href) return <Link href={href} aria-label={label} underline="none" sx={quickSx}>{body}</Link>
  return <Pressable onClick={onClick} aria-label={label} sx={quickSx}>{body}</Pressable>
}

export function QuickActions({ view }: { view: ContactView }) {
  const t = useContactsT()
  const email = view.emails[0]?.value
  const phone = view.phones[0]?.value
  const copy = (text: string) => void copyText(text).then((done) => notify(done ? t('con.copied') : t('con.copyFailed')))
  const items: Item[] = [
    ...(email ? [{ icon: MailIcon, label: t('con.quick.mail'), href: `mailto:${email}` } satisfies Item] : []),
    ...(phone ? [{ icon: PhoneIcon, label: t('con.quick.call'), href: telHref(phone) } satisfies Item] : []),
    ...(email || phone ? [{ icon: CopyIcon, label: t('con.quick.copy'), onClick: () => copy(email ?? phone ?? '') } satisfies Item] : []),
  ]
  if (items.length === 0) return null
  return (
    <Box role="group" aria-label={t('con.quick.label')} sx={{ display: 'flex', gap: 1, mb: 3, justifyContent: { xs: 'center', sm: 'flex-start' } }}>
      {items.map((item) => <QuickAction key={item.label} {...item} />)}
    </Box>
  )
}
