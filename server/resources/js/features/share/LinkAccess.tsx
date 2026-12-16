import { useState } from 'react'
import type { FileEntry, Role, ShareView } from '@/types/api'
import { httpApi } from '@/http/client'
import { currentTranslator, useT } from '@/i18n'
import { useLocale } from '@/i18n/locale'
import { Button } from '@/ui/Button'
import { Switch, TextField } from '@/ui/Fields'
import { DateField, Select } from '@/ui/kit'
import { Icon } from '@/ui/Icon'
import { notifyError } from '@/ui/hooks/snackbar'
import { cn } from '@/ui/shadcn/utils'
import { dateInputValue, expiryFromInput } from './expiry'
import { roleOptions } from './roles'
import type { ShareList } from './useShareList'
import { toApiTime } from '@/i18n/format'
import { failureText } from '@/i18n/serverErrors'
import { GlobeIcon, LockIcon } from 'lucide-react'

function fail(failure: unknown): void {
  notifyError(failureText(currentTranslator(), failure))
}

type Changes = Partial<{ role: Role; expiresAt: number | null; password: { kind: 'set'; password: string } | { kind: 'clear' } }>

function LinkSettings({ share, list }: { share: ShareView; list: ShareList }) {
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
      .then(list.replace, fail)
  return (
    <div className="mt-3 grid gap-3">
      <Select label={t('share.role')} value={share.role} onChange={(next) => save({ role: next === 'editor' ? 'editor' : 'viewer' })} options={roleOptions(t)} field />
      <DateField
        locale={locale}
        label={t('share.expires')}
        openLabel={t('share.pickDate')}
        value={dateInputValue(share.expiresAt) || null}
        min={dateInputValue(toApiTime(new Date()))}
        onChange={(iso) => save({ expiresAt: iso === null ? null : expiryFromInput(iso) })}
      />
      <div className="flex items-center gap-3">
        <Icon icon={LockIcon} size={20} />
        <span className="flex-1 text-sm">{t('share.passwordProtect')}</span>
        <Switch checked={hasPassword || editing} label={t('share.passwordProtect')} onChange={(on) => (on ? setEditing(true) : save({ password: { kind: 'clear' } }).then(() => setEditing(false)))} />
      </div>
      {editing || hasPassword ? (
        <form
          className="flex items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            const value = new FormData(event.currentTarget).get('password')
            if (typeof value === 'string' && value.length > 0) save({ password: { kind: 'set', password: value } }).then(() => setEditing(false))
          }}
        >
          <TextField name="password" type="password" label={hasPassword ? t('share.passwordChange') : t('share.newPassword')} autoComplete="new-password" autoFocus={editing} />
          <Button type="submit" variant="tonal">
            {t('common.save')}
          </Button>
        </form>
      ) : null}
    </div>
  )
}

export function LinkAccess({ entry, list }: { entry: FileEntry; list: ShareList }) {
  const t = useT()
  const link = list.shares.find((share) => share.grantee.kind === 'link')
  const enabled = link !== undefined
  const toggle = (value: string) => {
    if (value === 'anyone' && !link) {
      httpApi.createShare(entry.id, { grantee: { kind: 'link' }, role: 'viewer', expiresAt: null, password: null }).then(list.add, fail)
    } else if (value === 'restricted' && link) {
      httpApi.deleteShare(link.id).then(() => list.remove(link.id), fail)
    }
  }
  return (
    <section aria-labelledby="share-general-title">
      <h3 id="share-general-title" className="text-sm font-semibold">
        {t('share.generalAccess')}
      </h3>
      <div className="mt-2 flex items-center gap-3">
        <span className={cn('inline-flex size-8 shrink-0 items-center justify-center rounded-full', enabled ? 'bg-selected text-selected-foreground' : 'bg-muted text-muted-foreground')}>
          <Icon icon={enabled ? GlobeIcon : LockIcon} size={18} />
        </span>
        <div>
          <Select
            label={t('share.generalAccess')}
            value={enabled ? 'anyone' : 'restricted'}
            onChange={toggle}
            options={[
              { value: 'restricted', label: t('share.restricted'), text: t('share.restricted') },
              { value: 'anyone', label: t('share.anyoneWithLink'), text: t('share.anyoneWithLink') },
            ]}
          />
          <p className="text-xs text-muted-foreground">{enabled ? t('share.anyoneHint') : t('share.restrictedHint')}</p>
        </div>
      </div>
      {link && link.grantee.kind === 'link' ? <LinkSettings share={link} list={list} /> : null}
    </section>
  )
}
