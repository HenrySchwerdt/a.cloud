import styles from './Logo.module.css'

export function LogoMark({ size = 32 }: { size?: number }) {
  return <img src="/favicon.svg?v=3" width={size} height={size} alt="" />
}

export function Logo({ product, suffix, size = 32 }: { product: string; suffix?: string; size?: number }) {
  return (
    <span className={styles.logo}>
      <LogoMark size={size} />
      <span className={styles.name}>{product}</span>
      {suffix ? <span className={styles.suffix}>{suffix}</span> : null}
    </span>
  )
}
