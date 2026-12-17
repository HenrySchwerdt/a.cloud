import type { ChatMessage } from '@/types/api'
import { chatApi } from '@/http/chat'
import { httpApi } from '@/http/client'
import { FileNodePicker, type PickableFile } from '@/ui/FileNodePicker'
import { notify, notifyError } from '@/ui/hooks/snackbar'
import type { ChatTranslator } from './messages'

type Props = { message: ChatMessage; t: ChatTranslator; onClose: () => void }

async function searchFolders(query: string): Promise<PickableFile[]> {
  return (await httpApi.suggest(query)).entries.filter((entry) => entry.isDir)
}

export function SaveToFiles({ message, t, onClose }: Props) {
  const media = message.media
  if (!media) return null
  const save = (folder: PickableFile) => {
    onClose()
    chatApi
      .save(media.id, folder.id)
      .then(() => notify(t('chat.save.done')))
      .catch(() => notifyError(t('chat.save.failed')))
  }
  return <FileNodePicker title={t('chat.save.title')} placeholder={t('chat.save.search')} emptyText={t('chat.save.none')} search={searchFolders} onPick={save} onClose={onClose} />
}
