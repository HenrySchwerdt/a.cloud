import { useT } from '@/i18n'
import { Button } from '@/ui/Button'
import { Dialog } from '@/ui/Dialog'
import styles from './shortcuts.module.css'

const SHORTCUTS = [
  ['↑ ↓ ← →', 'shortcuts.move'],
  ['Shift + ↑ ↓', 'shortcuts.extend'],
  ['Space', 'shortcuts.toggle'],
  ['Enter', 'shortcuts.open'],
  ['Ctrl/⌘ + A', 'shortcuts.selectAll'],
  ['Esc', 'shortcuts.clear'],
  ['F2', 'shortcuts.rename'],
  ['S', 'shortcuts.star'],
  ['I', 'shortcuts.details'],
  ['Del', 'shortcuts.trash'],
  ['/', 'shortcuts.search'],
  ['?', 'shortcuts.help'],
] as const

export function ShortcutsDialog({ onClose }: { onClose: () => void }) {
  const t = useT()
  return (
    <Dialog
      open
      onOpenChange={(open) => (open ? undefined : onClose())}
      title={t('shortcuts.title')}
      width={480}
      actions={<Button onClick={onClose}>{t('common.close')}</Button>}
    >
      <dl className={styles.list}>
        {SHORTCUTS.map(([keys, label]) => (
          <div key={label} className={styles.row}>
            <dt>{t(label)}</dt>
            <dd>
              <kbd>{keys}</kbd>
            </dd>
          </div>
        ))}
      </dl>
    </Dialog>
  )
}
