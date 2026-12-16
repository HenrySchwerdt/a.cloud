import Box from '@mui/material/Box'
import { useT } from '@/i18n'
import { TagChip } from '@/ui/kit'
import { Menu } from '@/ui/Menu'
import { IconButton } from '@/ui/Button'
import type { WikiReaction } from '@/types/api'
import { send } from '../data/api'
import { SmilePlusIcon } from 'lucide-react'

const CHOICES = ['👍', '❤️', '🎉', '😄', '🤔', '👀']

export function Reactions({ pageId, reactions }: { pageId: number; reactions: readonly WikiReaction[] }) {
  const t = useT()
  const toggle = (emoji: string, on: boolean) => send('put', `/wiki/pages/${pageId}/reactions`, { on, emoji })
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, flexWrap: 'wrap' }} role="group" aria-label={t('wiki.reactions')}>
      {reactions.map((reaction) => (
        <TagChip key={reaction.emoji} selected={reaction.mine} label={`${reaction.emoji} ${reaction.count}`} onClick={() => toggle(reaction.emoji, !reaction.mine)} />
      ))}
      <Menu
        trigger={<IconButton small icon={SmilePlusIcon} label={t('wiki.reactions.add')} />}
        entries={CHOICES.map((emoji) => ({ id: emoji, label: emoji, onSelect: () => toggle(emoji, true) }))}
      />
    </Box>
  )
}
