import type { ReactNode } from 'react'
import { Icon, type IconName } from './Icon'
import styles from './EmptyState.module.css'

type Props = { icon: IconName; title: string; body?: string; action?: ReactNode; role?: 'alert' | 'status' }

export function EmptyState({ icon, title, body, action, role }: Props) {
  return (
    <div className={styles.empty} role={role}>
      <Icon name={icon} size={24} sx={{ color: 'text.secondary' }} />
      <h2 className={styles.title}>{title}</h2>
      {body ? <p className={styles.body}>{body}</p> : null}
      {action ? <div className={styles.action}>{action}</div> : null}
    </div>
  )
}
