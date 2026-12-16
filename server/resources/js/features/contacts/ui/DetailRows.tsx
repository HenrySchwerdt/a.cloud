import type { ReactNode } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { IconButton } from '@/ui/Button'
import { copyText } from '@/ui/hooks/clipboard'
import { notify } from '@/ui/hooks/snackbar'
import Link from '@mui/material/Link'
import { useContactsT } from '../messages'
import { ContactsIcon, type ContactsIconName } from './ContactsIcon'

type Props = { icon: ContactsIconName | null; primary: ReactNode; secondary?: string; href?: string; copy?: string; multiline?: boolean }

export function DetailRow({ icon, primary, secondary, href, copy, multiline }: Props) {
  const t = useContactsT()
  return (
    <Box sx={{ display: 'flex', alignItems: multiline ? 'flex-start' : 'center', gap: 2, py: 1, minHeight: 48, '&:hover .copy, &:focus-within .copy': { opacity: 1 } }}>
      <Box sx={{ width: 24, color: 'text.secondary', display: 'flex', pt: multiline ? 0.5 : 0 }}>{icon ? <ContactsIcon name={icon} size={22} /> : null}</Box>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        {href ? (
          <Link href={href} underline="hover" target={href.startsWith('http') ? '_blank' : undefined} rel={href.startsWith('http') ? 'noopener noreferrer' : undefined} sx={{ display: 'block', color: 'primary.main', fontSize: 14, wordBreak: 'break-word', whiteSpace: multiline ? 'pre-wrap' : 'normal' }}>{primary}</Link>
        ) : (
          <Typography sx={{ fontSize: 14, whiteSpace: multiline ? 'pre-wrap' : 'normal', wordBreak: 'break-word' }}>{primary}</Typography>
        )}
        {secondary ? <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>{secondary}</Typography> : null}
      </Box>
      {copy ? (
        <Box className="copy" sx={{ opacity: { xs: 1, md: 0 } }}>
          <IconButton small icon="content_copy" label={t('con.copy')} onClick={() => void copyText(copy).then((done) => notify(done ? t('con.copied') : t('con.copyFailed')))} />
        </Box>
      ) : null}
    </Box>
  )
}

export function DetailCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Box component="section" aria-label={title} sx={{ border: 1, borderColor: 'divider', borderRadius: '16px', px: 2.5, py: 2, bgcolor: 'background.paper' }}>
      <Typography component="h2" sx={{ fontSize: 16, fontWeight: 500, mb: 1 }}>{title}</Typography>
      {children}
    </Box>
  )
}
