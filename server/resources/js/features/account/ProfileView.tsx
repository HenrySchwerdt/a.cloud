import { router, usePage } from '@inertiajs/react'
import { useFormat, useT } from '@/i18n'
import { LocaleSelect } from '@/i18n/LocaleSelect'
import { Avatar } from '@/ui/Avatar'
import { Select } from '@/ui/kit'
import { ProgressBar } from '@/ui/ProgressBar'
import { AccountPage, Card } from './AccountPage'
import { ThemeChoice } from './ThemeChoice'
import styles from './account.module.css'

export function ProfileView() {
  const t = useT()
  const format = useFormat()
  const me = usePage().props.me
  if (!me) return null
  const { used, quota, trashed } = me.usage
  return (
    <AccountPage title={t('account.profile.title')} lead={t('account.profile.lead')}>
      <Card title={t('account.profile.basic')}>
        <div className={styles.identity}>
          <Avatar name={me.displayName} id={me.id} size={72} />
          <div>
            <p className={styles.name}>{me.displayName}</p>
            <p className={styles.muted}>{me.email ?? t('account.profile.noEmail')}</p>
          </div>
        </div>
        <dl className={styles.facts}>
          <dt>{t('account.profile.username')}</dt>
          <dd>{me.username}</dd>
          <dt>{t('account.profile.role')}</dt>
          <dd>{me.isAdmin ? t('account.profile.admin') : t('account.profile.member')}</dd>
        </dl>
      </Card>
      <Card title={t('account.profile.storage')}>
        {quota ? <ProgressBar value={used / quota} tone="meter" label={t('account.profile.storage')} /> : null}
        <p className={styles.muted}>
          {quota ? t('nav.storageUsedOf', { used: format.bytes(used), quota: format.bytes(quota) }) : t('nav.storageUsed', { used: format.bytes(used) })}
          {trashed > 0 ? ` · ${t('account.profile.inTrash', { size: format.bytes(trashed) })}` : ''}
        </p>
      </Card>
      <Card title={t('account.appearance.title')}>
        <div className={styles.setting}>
          <span>{t('account.appearance.theme')}</span>
          <ThemeChoice />
        </div>
        <div className={styles.setting}>
          <span>{t('account.startPage')}</span>
          <Select
            label={t('account.startPage')}
            value={me.startPage === 'files' ? 'files' : 'home'}
            onChange={(page) => router.put('/account/start-page', { page }, { preserveScroll: true })}
            options={[
              { value: 'home', label: t('home.title'), text: t('home.title') },
              { value: 'files', label: t('app.files'), text: t('app.files') },
            ]}
          />
        </div>
        <div className={styles.setting}>
          <span>{t('common.language')}</span>
          <LocaleSelect />
        </div>
      </Card>
    </AccountPage>
  )
}
