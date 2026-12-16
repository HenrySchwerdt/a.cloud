import { useState } from 'react'
import type { ChatPerson } from '@/types/api'
import { Avatar } from '@/ui/Avatar'
import { Checkbox } from '@/ui/Fields'
import { SearchField } from '@/ui/kit'
import type { ChatTranslator } from './messages'
import { filterPeople } from './model/rooms'

type Props = { people: readonly ChatPerson[]; selected: readonly string[]; exclude?: readonly string[]; t: ChatTranslator; onToggle: (username: string) => void }

export function PeoplePicker({ people, selected, exclude, t, onToggle }: Props) {
  const [query, setQuery] = useState('')
  const shown = filterPeople(people, query, exclude)
  return (
    <div className="flex flex-col gap-2">
      <SearchField label={t('chat.peopleSearch')} placeholder={t('chat.peopleSearch')} value={query} onChange={setQuery} onClear={() => setQuery('')} clearLabel={t('chat.close')} />
      <ul className="scroll-thin max-h-60 overflow-y-auto rounded-md border border-border">
        {shown.length === 0 ? <li className="px-3 py-2 text-sm text-muted-foreground">{t('chat.mention.none')}</li> : null}
        {shown.map((person) => (
          <li key={person.username} className="flex h-row items-center gap-2 border-b border-border px-3 last:border-b-0">
            <Avatar name={person.name} size={20} />
            <Checkbox className="flex-1" label={`${person.name} (@${person.username})`} checked={selected.includes(person.username)} onChange={() => onToggle(person.username)} />
          </li>
        ))}
      </ul>
    </div>
  )
}
