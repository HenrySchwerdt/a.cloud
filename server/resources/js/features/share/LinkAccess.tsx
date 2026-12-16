import { useState } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import type { FileEntry, Role, ShareView } from '@/types/api'
import { httpApi } from '@/http/client'
import { useResource } from '@/http/resource'
import { loaders, sharesCache } from '@/http/resources'
import { currentTranslator, toApiTime, useT } from '@/i18n'
import { Button } from '@/ui/Button'
import { InlineSelect, TextField } from '@/ui/Fields'
import { Icon } from '@/ui/Icon'
import { copyLink } from '@/ui/hooks/clipboard'
import { notify, notifyError } from '@/ui/hooks/snackbar'
import { addShare, removeShare, replaceShare } from './shareCache'
import { dateInputValue, expiryFromInput } from './expiry'
import { failureText } from '@/i18n/serverErrors'

function fail(failure: unknown): void {
  notifyError(failureText(currentTranslator(), failure))
}

type Changes = Partial<{ role: Role; expiresAt: number | null; password: { kind: 'set'; password: string } | { kind: 'clear' } }>

function LinkSettings({ nodeId, share, url }: { nodeId: number; share: ShareView; url: string }) {
  const t = useT()
  const [editing, setEditing] = useState(false)
  const hasPassword = share.grantee.kind === 'link' && share.grantee.hasPassword
  const save = (changes: Changes) =>
    httpApi
      .updateShare(share.id, {
        role: changes.role ?? share.role,
        expiresAt: changes.expiresAt === undefined ? share.expiresAt : changes.expiresAt,
        password: changes.password ?? { kind: 'keep' },
      })
      .then((saved) => replaceShare(nodeId, saved), fail)
  return (
    <Box sx={{ mt: 1.5, display: 'grid', gap: 1.5 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
        <InlineSelect label={t('share.role')} value={share.role} onChange={(event) => save({ role: event.target.value === 'editor' ? 'editor' : 'viewer' })}>
          <option value="viewer">{t('share.role.viewer')}</option>
          <option value="editor">{t('share.role.editor')}</option>
        </InlineSelect>
        <Box sx={{ flex: 1 }} />
        <Button variant="outlined" icon="link" onClick={() => copyLink(url).then((ok) => (ok ? notify(t('share.linkCopied')) : notifyError(t('error.generic'))))}>
          {t('share.copyLink')}
        </Button>
      </Box>
      <TextField
        type="date"
        label={t('share.expires')}
        defaultValue={dateInputValue(share.expiresAt)}
        min={dateInputValue(toApiTime(new Date()))}
        onChange={(event) => save({ expiresAt: expiryFromInput(event.target.value) })}
      />
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, color: 'text.secondary' }}>
        <Icon name="lock" size={20} />
        <Typography variant="body1" sx={{ flex: 1 }}>
          {hasPassword ? t('share.passwordSet') : t('share.noPassword')}
        </Typography>
        <Button compact onClick={() => setEditing(!editing)}>
          {editing ? t('common.cancel') : t('share.passwordChange')}
        </Button>
      </Box>
      {editing ? (
        <Box
          component="form"
          sx={{ display: 'flex', alignItems: 'center', gap: 1 }}
          onSubmit={(event) => {
            event.preventDefault()
            const value = new FormData(event.currentTarget).get('password')
            if (typeof value === 'string' && value.length > 0) save({ password: { kind: 'set', password: value } }).then(() => setEditing(false))
          }}
        >
          <TextField name="password" type="password" label={t('share.newPassword')} autoComplete="new-password" autoFocus />
          <Button type="submit" variant="tonal">
            {t('common.save')}
          </Button>
          {hasPassword ? <Button onClick={() => save({ password: { kind: 'clear' } }).then(() => setEditing(false))}>{t('share.passwordRemove')}</Button> : null}
        </Box>
      ) : null}
    </Box>
  )
}

export function LinkAccess({ entry }: { entry: FileEntry }) {
  const t = useT()
  const shares = useResource(sharesCache, String(entry.id), loaders.shares(entry.id))
  const link = shares.find((share) => share.grantee.kind === 'link')
  const enabled = link !== undefined
  const toggle = (value: string) => {
    if (value === 'anyone' && !link) {
      httpApi.createShare(entry.id, { grantee: { kind: 'link' }, role: 'viewer', expiresAt: null, password: null }).then((created) => addShare(entry.id, created), fail)
    } else if (value === 'restricted' && link) {
      httpApi.deleteShare(link.id).then(() => removeShare(entry.id, link.id), fail)
    }
  }
  return (
    <section aria-labelledby="share-general-title">
      <Typography id="share-general-title" variant="subtitle2" sx={{ mt: 2 }}>
        {t('share.generalAccess')}
      </Typography>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mt: 1 }}>
        <Box sx={{ width: 36, height: 36, borderRadius: '50%', display: 'grid', placeItems: 'center', backgroundColor: enabled ? 'primaryContainer.main' : 'surfaceContainerHigh', color: enabled ? 'primaryContainer.contrastText' : 'text.secondary' }}>
          <Icon name={enabled ? 'public' : 'lock'} size={20} />
        </Box>
        <Box>
          <InlineSelect label={t('share.generalAccess')} value={enabled ? 'anyone' : 'restricted'} onChange={(event) => toggle(event.target.value)}>
            <option value="restricted">{t('share.restricted')}</option>
            <option value="anyone">{t('share.anyoneWithLink')}</option>
          </InlineSelect>
          <Typography variant="body2" color="text.secondary">
            {enabled ? t('share.anyoneHint') : t('share.restrictedHint')}
          </Typography>
        </Box>
      </Box>
      {link && link.grantee.kind === 'link' ? <LinkSettings nodeId={entry.id} share={link} url={link.grantee.url} /> : null}
    </section>
  )
}
