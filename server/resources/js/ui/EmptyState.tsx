import type { ReactNode } from 'react'
import { Illustration, type IllustrationName } from './Illustrations'
import styles from './EmptyState.module.css'

type Props = { illustration: IllustrationName; title: string; body?: string; action?: ReactNode; role?: 'alert' | 'status' }

export function EmptyState({ illustration, title, body, action, role }: Props) {
  return (
    <div className={styles.empty} role={role}>
      <Illustration name={illustration} />
      <h2 className={styles.title}>{title}</h2>
      {body ? <p className={styles.body}>{body}</p> : null}
      {action ? <div className={styles.action}>{action}</div> : null}
    </div>
  )
}
