import { Suspense, use } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import type { ContactView } from '@/types/api'
import { Button, IconButton } from '@/ui/Button'
import { EmptyState } from '@/ui/EmptyState'
import { Menu, type MenuEntry } from '@/ui/Menu'
import { Skeleton } from '@/ui/Skeleton'
import { useHotkeys } from '@/ui/hooks/useHotkeys'
import { StatusChip } from '@/ui/kit'
import { loadView } from '../data/viewCache'
import { addressLines, companyLine, mapsHref, telHref, websiteHref } from '../model/display'
import { displayName, fieldsOfView } from '../model/draft'
import { birthdayText, labelText } from '../model/labels'
import { useContactActions } from '../state/actions'
import { useContacts, useSessionState } from '../state/context'
import { ContactAvatar } from './ContactAvatar'
import { DetailCard, DetailRow } from './DetailRows'
import { QuickActions } from './QuickActions'
import { Icon } from '@/ui/Icon'
import { ArrowLeftIcon, CakeIcon, CalendarIcon, CircleAlertIcon, DownloadIcon, EllipsisVerticalIcon, GlobeIcon, IdCardIcon, MailIcon, MapPinIcon, NotebookTextIcon, PencilIcon, PhoneIcon, StarIcon, Trash2Icon } from 'lucide-react'

type Props = { book: string; uid: string }

export function DetailScreen({ book, uid }: Props) {
  const { revision } = useSessionState()
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <Loaded book={book} uid={uid} revision={revision} />
    </Suspense>
  )
}

function DetailSkeleton() {
  return (
    <Box sx={{ maxWidth: 760, mx: 'auto', p: 3, display: 'flex', flexDirection: 'column', gap: 2 }} aria-busy="true">
      <Skeleton width={96} height={96} radius="50%" />
      <Skeleton width="40%" height={32} />
      <Skeleton height={160} radius={16} />
    </Box>
  )
}

function Loaded({ book, uid, revision }: Props & { revision: number }) {
  const view = use(loadView(book, uid, revision))
  const { t, go } = useContacts()
  if (!view) {
    return (
      <EmptyState icon={CircleAlertIcon} title={t('con.notFound')} body={t('con.notFound.body')} action={<Button variant="filled" onClick={() => go({ kind: 'list', label: null, book: null })}>{t('con.back')}</Button>} role="alert" />
    )
  }
  return <Detail view={view} />
}

function Detail({ view }: { view: ContactView }) {
  const { t, go, canWrite } = useContacts()
  const writable = canWrite(view.addressBookId)
  const actions = useContactActions()
  const fields = fieldsOfView(view)
  const name = displayName(fields) || t('con.noName')
  const line = companyLine(view.organization, view.jobTitle)
  const back = () => go({ kind: 'list', label: null, book: null })
  const edit = () => go({ kind: 'edit', book: view.addressBookId, uid: view.uid })
  useHotkeys((event) => {
    if (event.key === 'Escape') back()
    else if (event.key === 'e' && !event.metaKey && !event.ctrlKey && writable) edit()
  })
  const hasData = view.emails.length + view.phones.length + view.urls.length + view.addresses.length + view.dates.length + view.custom.length > 0 || view.birthday || view.notes
  return (
    <Box sx={{ maxWidth: 800, mx: 'auto', px: { xs: 2, sm: 3 }, pb: 6 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, py: 1.5 }}>
        <IconButton icon={ArrowLeftIcon} label={t('con.back')} onClick={back} />
        <Box sx={{ flex: 1 }} />
        {writable ? <IconButton icon={StarIcon} filled={view.isFavorite} aria-pressed={view.isFavorite} label={view.isFavorite ? t('con.favorite.remove') : t('con.favorite.add')} onClick={() => void actions.setFavorite(view, !view.isFavorite)} /> : null}
        {writable ? <Button variant="tonal" onClick={edit}>{t('con.edit')}</Button> : null}
        <Menu
          align="end"
          trigger={<IconButton icon={EllipsisVerticalIcon} label={t('con.moreFor', { name })} />}
          entries={[
            { id: 'export', label: t('con.export.one'), icon: <Icon icon={DownloadIcon} size={20} />, onSelect: () => actions.exportSelection([view]) },
            ...(writable ? [{ kind: 'separator', id: 'sep' } satisfies MenuEntry, { id: 'delete', label: t('con.delete'), icon: <Icon icon={Trash2Icon} size={20} />, danger: true, onSelect: () => void actions.remove([view]).then(back) } satisfies MenuEntry] : []),
          ]}
        />
      </Box>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 2, sm: 3 }, mb: 3, flexDirection: { xs: 'column', sm: 'row' }, textAlign: { xs: 'center', sm: 'left' } }}>
        <ContactAvatar name={name} size={112} photo={view.hasPhoto ? { book: view.addressBookId, uid: view.uid, etag: view.etag } : null} />
        <Box sx={{ minWidth: 0 }}>
          <Typography component="h1" variant="h4" sx={{ wordBreak: 'break-word' }}>{name}</Typography>
          {view.nickname ? <Typography sx={{ color: 'text.secondary' }}>“{view.nickname}”</Typography> : null}
          {line ? <Typography sx={{ color: 'text.secondary', fontSize: 14 }}>{line}</Typography> : null}
          {view.labels.length > 0 ? (
            <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap', mt: 1, justifyContent: { xs: 'center', sm: 'flex-start' } }}>
              {view.labels.map((label) => <StatusChip key={label} label={label} href={`/contacts?label=${encodeURIComponent(label)}`} />)}
            </Box>
          ) : null}
        </Box>
      </Box>
      {writable ? null : <Typography role="note" sx={{ mb: 2, fontSize: 14, color: 'text.secondary' }}>{t('con.readonly')}</Typography>}
      <QuickActions view={view} />
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {hasData ? (
          <DetailCard title={t('con.detail.info')}>
            {view.emails.map((entry, at) => <DetailRow key={`e${at}`} icon={at === 0 ? MailIcon : null} primary={entry.value} secondary={labelText(entry.label, t)} href={`mailto:${entry.value}`} copy={entry.value} />)}
            {view.phones.map((entry, at) => <DetailRow key={`p${at}`} icon={at === 0 ? PhoneIcon : null} primary={entry.value} secondary={labelText(entry.label, t)} href={telHref(entry.value)} copy={entry.value} />)}
            {view.addresses.map((entry, at) => {
              const lines = addressLines(entry)
              return <DetailRow key={`a${at}`} icon={at === 0 ? MapPinIcon : null} primary={lines.join('\n')} secondary={labelText(entry.label, t)} href={mapsHref(lines)} copy={lines.join(', ')} multiline />
            })}
            {view.urls.map((entry, at) => <DetailRow key={`u${at}`} icon={at === 0 ? GlobeIcon : null} primary={entry.value} secondary={labelText(entry.label, t)} href={websiteHref(entry.value)} copy={entry.value} />)}
            {view.dates.map((entry, at) => <DetailRow key={`d${at}`} icon={CalendarIcon} primary={birthdayText(entry.value, t.locale)} secondary={labelText(entry.label, t)} />)}
            {view.custom.map((entry, at) => <DetailRow key={`c${at}`} icon={IdCardIcon} primary={entry.value} secondary={entry.label} copy={entry.value} />)}
            {view.birthday ? <DetailRow icon={CakeIcon} primary={birthdayText(view.birthday, t.locale)} secondary={t('con.birthday')} /> : null}
          </DetailCard>
        ) : (
          <DetailCard title={t('con.detail.info')}>
            <Typography sx={{ color: 'text.secondary', fontSize: 14, mb: 1 }}>{t('con.detail.empty')}</Typography>
            <Button variant="text" icon={PencilIcon} onClick={edit}>{t('con.detail.add')}</Button>
          </DetailCard>
        )}
        {view.notes ? (
          <DetailCard title={t('con.notes')}>
            <DetailRow icon={NotebookTextIcon} primary={view.notes} multiline />
          </DetailCard>
        ) : null}
      </Box>
    </Box>
  )
}
