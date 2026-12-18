import type { ChatMember } from '@/types/api'
import { Avatar } from '@/ui/Avatar'
import { Frame } from '@/ui/Box'
import { RowButton } from '@/ui/kit'
import { cn } from '@/ui/cn'
import type { ChatTranslator } from './messages'

type Props = { members: readonly ChatMember[]; active: number; t: ChatTranslator; onPick: (member: ChatMember) => void }

export function MentionList({ members, active, t, onPick }: Props) {
  return (
    <Frame tone="elevated" className="absolute right-0 bottom-full left-0 z-10 mb-1 max-h-60 overflow-y-auto p-1">
      <ul role="listbox" aria-label={t('chat.members')}>
        {members.length === 0 ? <li className="px-2 py-1.5 text-sm text-muted-foreground">{t('chat.mention.none')}</li> : null}
        {members.map((member, index) => (
          <li key={member.userId} role="option" aria-selected={index === active}>
            <RowButton
              tabIndex={-1}
              onMouseDown={(event) => {
                event.preventDefault()
                onPick(member)
              }}
              className={cn('gap-2 px-2 text-base', index === active && 'bg-accent')}
            >
              <Avatar name={member.name} size={20} />
              <span className="min-w-0 flex-1 truncate">{member.name}</span>
              <span className="shrink-0 text-xs text-subtle">@{member.username}</span>
            </RowButton>
          </li>
        ))}
      </ul>
    </Frame>
  )
}
