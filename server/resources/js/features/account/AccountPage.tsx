import type { ReactNode } from 'react'
import styles from './account.module.css'

type Props = { title: string; lead?: string; children: ReactNode }

export function AccountPage({ title, lead, children }: Props) {
  return (
    <div className={`${styles.page} scroll-thin`}>
      <div className={styles.column}>
        <h1 className={styles.title}>{title}</h1>
        {lead ? <p className={styles.lead}>{lead}</p> : null}
        {children}
      </div>
    </div>
  )
}

export function Card({ title, children, label }: { title?: string; children: ReactNode; label?: string }) {
  return (
    <section className={styles.card} aria-label={label ?? title}>
      {title ? <h2 className={styles.cardTitle}>{title}</h2> : null}
      {children}
    </section>
  )
}
