import { useState } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import type { FileEntry, Role, ShareView } from '@/types/api'
import { httpApi } from '@/http/client'
import { useResource } from '@/http/resource'
import { loaders, sharesCache } from '@/http/resources'
import { currentTranslator, useT } from '@/i18n'
import { useLocale } from '@/i18n/locale'
import { Button } from '@/ui/Button'
import { Switch, TextField } from '@/ui/Fields'
import { DateField, Select } from '@/ui/kit'
import { Icon } from '@/ui/Icon'
import { notifyError } from '@/ui/hooks/snackbar'
import { addShare, removeShare, replaceShare } from './shareCache'
import { dateInputValue, expiryFromInput } from './expiry'
import { toApiTime } from '@/i18n/format'
import { failureText } from '@/i18n/serverErrors'
import { GlobeIcon, LockIcon } from 'lucide-react'

function fail(failure: unknown): void {
  notifyError(failureText(currentTranslator(), failure))
}

type Changes = Partial<{ role: Role; expiresAt: number | null; password: { kind: 'set'; password: string } | { kind: 'clear' } }>

function LinkSettings({ nodeId, share }: { nodeId: number; share: ShareView }) {
  const t = useT()
  const locale = useLocale()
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
        <Select
          label={t('share.role')}
          value={share.role}
          onChange={(next) => save({ role: next === 'editor' ? 'editor' : 'viewer' })}
          options={[
            { value: 'viewer', label: t('share.role.viewer'), text: t('share.role.viewer'), description: t('share.role.viewerHint') },
            { value: 'editor', label: t('share.role.editor'), text: t('share.role.editor'), description: t('share.role.editorHint') },
          ]}
        />
      </Box>
      <DateField
        locale={locale}
        label={t('share.expires')}
        openLabel={t('share.expires')}
        value={dateInputValue(share.expiresAt) || null}
        min={dateInputValue(toApiTime(new Date()))}
        onChange={(iso) => save({ expiresAt: iso === null ? null : expiryFromInput(iso) })}
      />
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
        <Icon icon={LockIcon} size={20} />
        <Typography variant="body1" sx={{ flex: 1 }}>{t('share.passwordProtect')}</Typography>
        <Switch checked={hasPassword || editing} label={t('share.passwordProtect')} onChange={(on) => (on ? setEditing(true) : save({ password: { kind: 'clear' } }).then(() => setEditing(false)))} />
      </Box>
      {editing || hasPassword ? (
        <Box
          component="form"
          sx={{ display: 'flex', alignItems: 'center', gap: 1 }}
          onSubmit={(event) => {
            event.preventDefault()
            const value = new FormData(event.currentTarget).get('password')
            if (typeof value === 'string' && value.length > 0) save({ password: { kind: 'set', password: value } }).then(() => setEditing(false))
          }}
        >
          <TextField filled name="password" type="password" label={hasPassword ? t('share.passwordChange') : t('share.newPassword')} autoComplete="new-password" autoFocus={editing} />
          <Button type="submit" variant="tonal">
            {t('common.save')}
          </Button>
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
          <Icon icon={enabled ? GlobeIcon : LockIcon} size={20} />
        </Box>
        <Box>
          <Select
            label={t('share.generalAccess')}
            value={enabled ? 'anyone' : 'restricted'}
            onChange={toggle}
            options={[
              { value: 'restricted', label: t('share.restricted'), text: t('share.restricted') },
              { value: 'anyone', label: t('share.anyoneWithLink'), text: t('share.anyoneWithLink') },
            ]}
          />
          <Typography variant="body2" color="text.secondary">
            {enabled ? t('share.anyoneHint') : t('share.restrictedHint')}
          </Typography>
        </Box>
      </Box>
      {link && link.grantee.kind === 'link' ? <LinkSettings nodeId={entry.id} share={link} /> : null}
    </section>
  )
}
