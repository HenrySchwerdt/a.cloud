import type { ReactNode } from 'react'
import { Link } from '@inertiajs/react'
import styles from './shell.module.css'

export function Brand({ icon, name, href }: { icon: ReactNode; name: string; href: string }) {
  return (
    <Link href={href} className={styles.brand} aria-label={name}>
      {icon}
      <span className={styles.brandName}>{name}</span>
    </Link>
  )
}
