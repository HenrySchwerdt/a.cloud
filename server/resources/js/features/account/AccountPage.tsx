import type { ReactNode } from 'react'
import { Page } from '@/ui/Page'
import styles from './account.module.css'

type Props = { title: string; lead?: string; children: ReactNode }

export function AccountPage({ title, lead, children }: Props) {
  return (
    <Page title={title} lead={lead} width="narrow">
      <div className={styles.column}>{children}</div>
    </Page>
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
