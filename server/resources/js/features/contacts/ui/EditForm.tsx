import { useState, type ReactNode } from 'react'
import Box from '@mui/material/Box'
import { TextField } from '@/ui/Fields'
import { DateField, DisclosureSection, InlineInput } from '@/ui/kit'
import type { ContactView } from '@/types/api'
import { useContactsT } from '../messages'
import { displayName } from '../model/draft'
import { mergeLabels, addPendingLabel, usePendingLabels } from '../model/pendingLabels'
import type { EditorAction, EditorState } from '../model/editorState'
import { useSessionState } from '../state/context'
import { AddressRows } from './AddressRows'
import { ContactLabelsField } from './ContactLabelsField'
import { CustomRows, DateRows } from './ExtraRows'
import { LabelDialog } from './LabelDialog'
import { PhotoField } from './PhotoField'
import { ValueRows } from './ValueRows'
import { Icon, type LucideIcon } from '@/ui/Icon'
import { Building2Icon, CakeIcon, GlobeIcon, MailIcon, NotebookTextIcon, PhoneIcon } from 'lucide-react'

type Props = { state: EditorState; dispatch: (action: EditorAction) => void; view: ContactView | null }

function Line({ icon, children }: { icon: LucideIcon | null; children: ReactNode }) {
  return (
    <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-start' }}>
      <Box sx={{ width: 40, display: 'flex', color: 'text.secondary', flex: 'none', pt: 1.75 }}>{icon ? <Icon icon={icon} size={24} /> : null}</Box>
      <Box sx={{ flex: 1, minWidth: 0 }}>{children}</Box>
    </Box>
  )
}

export function EditForm({ state, dispatch, view }: Props) {
  const t = useContactsT()
  const { fields } = state
  const { meta } = useSessionState()
  const pending = usePendingLabels()
  const [creating, setCreating] = useState(false)
  const known = mergeLabels((meta?.labels ?? []).map((label) => label.name), [...pending, ...fields.labels])
  const text = (key: 'prefix' | 'givenName' | 'middleName' | 'familyName' | 'suffix' | 'nickname' | 'organization' | 'jobTitle', label: Parameters<typeof t>[0], autoComplete?: string) => (
    <TextField label={t(label)} autoComplete={autoComplete} value={fields[key]} onChange={(event) => dispatch({ type: 'field', key, value: event.target.value })} />
  )
  const name = displayName(fields)
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Box sx={{ display: 'flex', gap: 3, alignItems: 'center', flexDirection: { xs: 'column', sm: 'row' } }}>
        <PhotoField name={name || '?'} existing={view?.hasPhoto ? { book: view.addressBookId, uid: view.uid, etag: view.etag } : null} photo={state.photo} onChange={(photo) => dispatch({ type: 'photo', photo })} />
        <Box sx={{ flex: 1, width: '100%', display: 'grid', gap: 1.5, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
          {text('givenName', 'con.field.givenName', 'given-name')}
          {text('familyName', 'con.field.familyName', 'family-name')}
        </Box>
      </Box>
      <Line icon={null}>
        <DisclosureSection title={t('con.field.moreNames')}>
          <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
            {text('prefix', 'con.field.prefix', 'honorific-prefix')}
            {text('middleName', 'con.field.middleName', 'additional-name')}
            {text('suffix', 'con.field.suffix', 'honorific-suffix')}
            {text('nickname', 'con.field.nickname', 'nickname')}
          </Box>
        </DisclosureSection>
      </Line>
      <Line icon={Building2Icon}>
        <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
          {text('organization', 'con.field.company', 'organization')}
          {text('jobTitle', 'con.field.jobTitle', 'organization-title')}
        </Box>
      </Line>
      <ValueRows list="emails" icon={MailIcon} rows={fields.emails} dispatch={dispatch} fieldKey="con.field.email" addKey="con.email.add" type="email" autoComplete="email" />
      <ValueRows list="phones" icon={PhoneIcon} rows={fields.phones} dispatch={dispatch} fieldKey="con.field.phone" addKey="con.phone.add" type="tel" autoComplete="tel" />
      <AddressRows rows={fields.addresses} dispatch={dispatch} />
      <ValueRows list="urls" icon={GlobeIcon} rows={fields.urls} dispatch={dispatch} fieldKey="con.field.website" addKey="con.website.add" type="url" autoComplete="url" />
      <Line icon={CakeIcon}>
        <Box sx={{ maxWidth: 260 }}>
          <DateField locale={t.locale === 'de' ? 'de' : 'en'} label={t('con.birthday')} value={fields.birthday} onChange={(iso) => dispatch({ type: 'field', key: 'birthday', value: iso })} openLabel={t('con.birthday.open')} />
        </Box>
      </Line>
      <DateRows rows={fields.dates} dispatch={dispatch} />
      <CustomRows rows={fields.custom} dispatch={dispatch} />
      <Line icon={NotebookTextIcon}>
        <InlineInput multiline label={t('con.notes')} placeholder={t('con.notes')} value={fields.notes} onChange={(event) => dispatch({ type: 'field', key: 'notes', value: event.target.value })} height={96} />
      </Line>
      <ContactLabelsField value={fields.labels} known={known} onChange={(labels) => dispatch({ type: 'labels', labels })} onNew={() => setCreating(true)} />
      <LabelDialog
        open={creating}
        title={t('con.label.new')}
        initial=""
        confirm={t('con.label.apply')}
        taken={known}
        onClose={() => setCreating(false)}
        onSubmit={(label) => {
          setCreating(false)
          addPendingLabel(pending, label)
          dispatch({ type: 'labels', labels: [...fields.labels, label] })
        }}
      />
    </Box>
  )
}
