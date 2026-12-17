import { router, usePage } from '@inertiajs/react'
import type { MailAddressView, ProfileView as Profile } from '@/types/api'
import { useMailT } from '@/features/mail/light'
import { useFormat, useT } from '@/i18n'
import { LocaleSelect } from '@/i18n/LocaleSelect'
import { Card } from '@/ui/Card'
import { Meter } from '@/ui/Meter'
import { Select, StatusChip, Properties, Property } from '@/ui/kit'
import { AccountPage } from './AccountPage'
import { DataCard } from './DataCard'
import { IdentityCard } from './IdentityCard'
import { NotificationsCard } from './NotificationsCard'
import { ThemeChoice } from './ThemeChoice'

const NO_PROFILE: Profile = { timeZone: '', avatarVersion: null, preferences: [], hasPassword: true, canEditIdentity: true }

export function ProfileView({ profile = NO_PROFILE, addresses = [] }: { profile?: Profile; addresses?: MailAddressView[] }) {
  const t = useT()
  const m = useMailT()
  const format = useFormat()
  const me = usePage().props.me
  if (!me) return null
  const { used, quota, trashed } = me.usage
  const startPage = me.startPage === 'files' ? 'files' : 'home'
  return (
    <AccountPage title={t('account.profile.title')} lead={t('account.profile.lead')}>
      <IdentityCard me={me} profile={profile} />
      <Card title={t('account.profile.access')} description={t('account.profile.accessBody')}>
        <Properties label={t('account.profile.access')}>
          <Property label={t('account.profile.username')}>{me.username}</Property>
          <Property label={t('account.profile.role')}>
            <StatusChip label={me.isAdmin ? t('account.profile.admin') : t('account.profile.member')} tone={me.isAdmin ? 'primary' : 'neutral'} />
          </Property>
        </Properties>
      </Card>
      <Card title={m('mail.account.title')} description={m('mail.account.body')}>
        {addresses.length === 0 ? (
          <p className="text-sm text-muted-foreground">{m('mail.noAddress')}</p>
        ) : (
          <Properties label={m('mail.account.title')}>
            {addresses.map((address) => (
              <Property key={address.id} label={address.kind === 'primary' ? m('mail.admin.primary') : m('mail.admin.alias')}>
                {address.address}
              </Property>
            ))}
          </Properties>
        )}
      </Card>
      <Card title={t('account.profile.storage')} description={t('account.profile.storageBody')}>
        {quota ? <Meter value={used / quota} label={t('account.profile.storage')} /> : null}
        <p className="text-sm text-muted-foreground">
          {quota ? t('nav.storageUsedOf', { used: format.bytes(used), quota: format.bytes(quota) }) : t('nav.storageUsed', { used: format.bytes(used) })}
          {trashed > 0 ? ` · ${t('account.profile.inTrash', { size: format.bytes(trashed) })}` : ''}
        </p>
      </Card>
      <Card title={t('account.appearance.title')} description={t('account.appearance.body')}>
        <Properties label={t('account.appearance.title')}>
          <Property label={t('account.appearance.theme')}>
            <ThemeChoice />
          </Property>
          <Property label={t('account.startPage')}>
            <Select
              field
              label={t('account.startPage')}
              value={startPage}
              onChange={(page) => router.put('/account/start-page', { page }, { preserveScroll: true })}
              options={[
                { value: 'home', label: t('home.title'), text: t('home.title') },
                { value: 'files', label: t('app.files'), text: t('app.files') },
              ]}
            />
          </Property>
          <Property label={t('common.language')}>
            <LocaleSelect />
          </Property>
        </Properties>
      </Card>
      <NotificationsCard preferences={profile.preferences} />
      <DataCard username={me.username} hasPassword={profile.hasPassword} />
    </AccountPage>
  )
}
