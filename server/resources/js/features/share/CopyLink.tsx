import type { FileEntry } from '@/types/api'
import { useResource } from '@/http/resource'
import { loaders, sharesCache } from '@/http/resources'
import { urls, withQuery } from '@/http/url'
import { useT } from '@/i18n'
import { Button } from '@/ui/Button'
import { copyLink } from '@/ui/hooks/clipboard'
import { notify, notifyError } from '@/ui/hooks/snackbar'
import { LinkIcon } from 'lucide-react'

export function CopyLink({ entry }: { entry: FileEntry }) {
  const t = useT()
  const shares = useResource(sharesCache, String(entry.id), loaders.shares(entry.id))
  const link = shares.find((share) => share.grantee.kind === 'link')
  const target = link && link.grantee.kind === 'link' ? link.grantee.url : entry.isDir ? urls.folder(entry.id) : withQuery('/files/search', { q: entry.name, open: entry.id })
  return (
    <Button variant="outlined" icon={LinkIcon} onClick={() => copyLink(target).then((ok) => (ok ? notify(t('share.linkCopied')) : notifyError(t('error.generic'))))}>
      {t('share.copyLink')}
    </Button>
  )
}
