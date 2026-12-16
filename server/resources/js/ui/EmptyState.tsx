import Box from '@mui/material/Box'
import type { ReactNode } from 'react'
import { Icon, type LucideIcon } from './Icon'
import styles from './EmptyState.module.css'

type Props = { icon: LucideIcon; title: string; body?: string; action?: ReactNode; role?: 'alert' | 'status' }

export function EmptyState({ icon, title, body, action, role }: Props) {
  return (
    <div className={styles.empty} role={role}>
      <Box component="span" sx={{ display: 'inline-flex', flex: 'none', color: 'text.secondary' }}><Icon icon={icon} size={24} /></Box>
      <h2 className={styles.title}>{title}</h2>
      {body ? <p className={styles.body}>{body}</p> : null}
      {action ? <div className={styles.action}>{action}</div> : null}
    </div>
  )
}
