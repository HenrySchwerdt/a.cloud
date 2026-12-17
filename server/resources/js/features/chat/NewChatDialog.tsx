import { useReducer } from 'react'
import type { ChatPerson } from '@/types/api'
import { Button } from '@/ui/Button'
import { LockOpenIcon } from 'lucide-react'
import { Icon } from '@/ui/Icon'
import { Dialog, DialogActions } from '@/ui/Dialog'
import { TextField } from '@/ui/Fields'
import { ToggleChip } from '@/ui/kit'
import { chatActions } from './actions'
import type { ChatTranslator } from './messages'
import { PeoplePicker } from './PeoplePicker'
import { NEW_CHAT, newChatReady, newChatReducer } from './model/newChat'

type Props = { open: boolean; onOpenChange: (open: boolean) => void; people: ChatPerson[]; t: ChatTranslator }

export function NewChatDialog({ open, onOpenChange, people, t }: Props) {
  const [state, dispatch] = useReducer(newChatReducer, NEW_CHAT)
  const { direct, name, topic, members } = state
  const submit = () => {
    dispatch({ type: 'busy', busy: true })
    chatActions.create({ name: direct ? '' : name.trim(), topic: topic.trim(), members, direct }, { onSuccess: () => onOpenChange(false), onFinish: () => dispatch({ type: 'busy', busy: false }) })
  }
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={t('chat.newTitle')}
      closeLabel={t('chat.close')}
      actions={
        <DialogActions>
          <Button variant="text" onClick={() => onOpenChange(false)}>
            {t('chat.cancel')}
          </Button>
          <Button variant="filled" disabled={!newChatReady(state)} onClick={submit}>
            {direct ? t('chat.start') : t('chat.create')}
          </Button>
        </DialogActions>
      }
    >
      <div className="flex flex-col gap-3">
        <div className="flex gap-2">
          <ToggleChip label={t('chat.kind.direct')} pressed={direct} onChange={() => dispatch({ type: 'kind', direct: true })} />
          <ToggleChip label={t('chat.kind.group')} pressed={!direct} onChange={() => dispatch({ type: 'kind', direct: false })} />
        </div>
        <p className="flex items-center gap-1.5 text-sm text-muted-foreground" data-plain>
          <Icon icon={LockOpenIcon} size={14} />
          {direct ? t('chat.plain.dm') : t('chat.plain.room')}
        </p>
        {direct ? null : (
          <>
            <TextField label={t('chat.roomName')} value={name} maxLength={120} onChange={(event) => dispatch({ type: 'name', name: event.target.value })} />
            <TextField label={t('chat.topic')} value={topic} maxLength={250} onChange={(event) => dispatch({ type: 'topic', topic: event.target.value })} />
          </>
        )}
        <PeoplePicker people={people} selected={members} t={t} onToggle={(username) => dispatch({ type: 'toggle', username })} />
      </div>
    </Dialog>
  )
}
