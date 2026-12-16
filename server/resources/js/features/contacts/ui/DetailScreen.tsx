import type { ContactView } from '@/types/api'
import { Button, IconButton } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { Menu, type MenuEntry } from '@/ui/Menu'
import { Properties, Tag } from '@/ui/kit'
import { useHotkeys } from '@/ui/hooks/useHotkeys'
import { addressLines, companyLine, mapsHref, telHref, websiteHref } from '../model/display'
import { displayName, fieldsOfView } from '../model/draft'
import { birthdayText, labelText } from '../model/labels'
import { listView } from '../model/route'
import { useContactActions } from '../state/actions'
import { useContacts } from '../state/context'
import { ContactAvatar } from './ContactAvatar'
import { DetailRow } from './DetailRows'
import { Missing } from './Missing'
import { QuickActions } from './QuickActions'
import { ScreenHeader } from './ScreenHeader'
import { DownloadIcon, EllipsisVerticalIcon, PencilIcon, StarIcon, Trash2Icon } from 'lucide-react'

export function DetailScreen({ contact }: { contact: ContactView | null }) {
  return contact ? <Detail view={contact} /> : <Missing />
}

function Detail({ view }: { view: ContactView }) {
  const { t, go, canWrite } = useContacts()
  const writable = canWrite(view.addressBookId)
  const actions = useContactActions()
  const fields = fieldsOfView(view)
  const name = displayName(fields) || t('con.noName')
  const line = companyLine(view.organization, view.jobTitle)
  const back = () => go(listView())
  const edit = () => go({ kind: 'edit', book: view.addressBookId, uid: view.uid })
  useHotkeys((event) => {
    if (event.key === 'Escape') back()
    else if (event.key === 'e' && !event.metaKey && !event.ctrlKey && writable) edit()
  })
  const hasData = view.emails.length + view.phones.length + view.urls.length + view.addresses.length + view.dates.length + view.custom.length > 0 || view.birthday || view.notes
  const entries: MenuEntry[] = [
    { id: 'export', label: t('con.export.one'), icon: <Icon icon={DownloadIcon} size={16} />, onSelect: () => actions.exportSelection([view]) },
    ...(writable ? [{ kind: 'separator', id: 'sep' } satisfies MenuEntry, { id: 'delete', label: t('con.delete'), icon: <Icon icon={Trash2Icon} size={16} />, danger: true, onSelect: () => void actions.remove([view], false).then((done) => (done ? back() : undefined)) } satisfies MenuEntry] : []),
  ]
  const actionBar = (
    <>
      {writable ? <IconButton small icon={StarIcon} filled={view.isFavorite} aria-pressed={view.isFavorite} label={view.isFavorite ? t('con.favorite.remove') : t('con.favorite.add')} onClick={() => void actions.setFavorite(view, !view.isFavorite)} className={view.isFavorite ? 'text-signal-amber hover:text-signal-amber [&_svg]:text-signal-amber' : undefined} /> : null}
      {writable ? <Button variant="outlined" icon={PencilIcon} onClick={edit}>{t('con.edit')}</Button> : null}
      <Menu align="end" trigger={<IconButton small icon={EllipsisVerticalIcon} label={t('con.moreFor', { name })} />} entries={entries} />
    </>
  )
  return (
    <div className="flex min-h-full flex-col">
      <ScreenHeader title={t('con.nav.all')} back={back} actions={actionBar} />
      <div className="flex max-w-180 flex-col gap-6 px-6 py-6">
        <div className="flex items-center gap-4">
          <ContactAvatar name={name} size={64} photo={view.hasPhoto ? { book: view.addressBookId, uid: view.uid, etag: view.etag } : null} />
          <div className="flex min-w-0 flex-col gap-1">
            <h2 className="truncate text-xl font-semibold tracking-tight">{name}</h2>
            {view.nickname ? <p className="text-sm text-muted-foreground">{`“${view.nickname}”`}</p> : null}
            {line ? <p className="text-sm text-muted-foreground">{line}</p> : null}
            {view.labels.length > 0 ? (
              <div className="flex flex-wrap gap-1 pt-1">
                {view.labels.map((label) => <Tag key={label}>{label}</Tag>)}
              </div>
            ) : null}
          </div>
        </div>
        {writable ? null : <p role="note" className="text-sm text-muted-foreground">{t('con.readonly')}</p>}
        <QuickActions view={view} />
        <section aria-label={t('con.detail.info')} className="border-t border-border pt-4">
          {hasData ? (
            <Properties label={t('con.detail.info')}>
              {view.emails.map((entry, at) => <DetailRow key={`e${at}`} label={at === 0 ? t('con.field.email') : ''} hint={labelText(entry.label, t)} href={`mailto:${entry.value}`} copy={entry.value}>{entry.value}</DetailRow>)}
              {view.phones.map((entry, at) => <DetailRow key={`p${at}`} label={at === 0 ? t('con.field.phone') : ''} hint={labelText(entry.label, t)} href={telHref(entry.value)} copy={entry.value}>{entry.value}</DetailRow>)}
              {view.addresses.map((entry, at) => {
                const lines = addressLines(entry)
                return <DetailRow key={`a${at}`} label={at === 0 ? t('con.field.address') : ''} hint={labelText(entry.label, t)} href={mapsHref(lines)} copy={lines.join(', ')} multiline>{lines.join('\n')}</DetailRow>
              })}
              {view.urls.map((entry, at) => <DetailRow key={`u${at}`} label={at === 0 ? t('con.field.website') : ''} hint={labelText(entry.label, t)} href={websiteHref(entry.value)} copy={entry.value}>{entry.value}</DetailRow>)}
              {view.birthday ? <DetailRow label={t('con.birthday')}>{birthdayText(view.birthday, t.locale)}</DetailRow> : null}
              {view.dates.map((entry, at) => <DetailRow key={`d${at}`} label={labelText(entry.label, t)}>{birthdayText(entry.value, t.locale)}</DetailRow>)}
              {view.custom.map((entry, at) => <DetailRow key={`c${at}`} label={entry.label} copy={entry.value}>{entry.value}</DetailRow>)}
              {view.notes ? <DetailRow label={t('con.notes')} multiline>{view.notes}</DetailRow> : null}
            </Properties>
          ) : (
            <div className="flex flex-col items-start gap-2">
              <p className="text-sm text-muted-foreground">{t('con.detail.empty')}</p>
              {writable ? <Button variant="outlined" icon={PencilIcon} onClick={edit}>{t('con.detail.add')}</Button> : null}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
