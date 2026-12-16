import { useT } from '@/i18n'
import { Menu } from '@/ui/Menu'
import { Button } from '@/ui/Button'
import Box from '@mui/material/Box'
import { Pressable } from '@/ui/kit'

export const EMOJIS = ['📚', '📖', '📝', '🏠', '🚀', '🎯', '💡', '🛠️', '🧭', '📊', '🗂️', '🔒', '👥', '⚙️', '🌱', '🧪', '📅', '✅', '⭐', '🔥', '❤️', '🎉', '📌', '🧠']

type Props = { value: string; onChange: (emoji: string) => void; allowNone?: boolean }

export function EmojiField({ value, onChange, allowNone }: Props) {
  const t = useT()
  return (
    <Menu
      trigger={
        <Button variant="neutral" aria-label={t('wiki.emoji.pick')} style={{ minWidth: 56, height: 56, fontSize: 24 }}>
          {value || '＋'}
        </Button>
      }
      entries={[
        {
          kind: 'node',
          id: 'grid',
          node: (
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(6, 40px)', gap: 0.5, p: 1 }}>
              {EMOJIS.map((emoji) => (
                <Pressable key={emoji} aria-label={emoji} onClick={() => onChange(emoji)} sx={{ width: 40, height: 40, borderRadius: 2, fontSize: 22, bgcolor: emoji === value ? 'secondaryContainer.main' : 'transparent', '&:hover': { bgcolor: 'action.hover' } }}>
                  {emoji}
                </Pressable>
              ))}
            </Box>
          ),
        },
        ...(allowNone ? [{ id: 'none', label: t('wiki.emoji.none'), onSelect: () => onChange('') }] : []),
      ]}
    />
  )
}
