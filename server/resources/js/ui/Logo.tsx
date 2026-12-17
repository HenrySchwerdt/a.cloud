import styles from './Logo.module.css'

export function LogoMark({ size = 32, src = '/favicon.svg?v=3' }: { size?: number; src?: string }) {
  return <img src={src} width={size} height={size} alt="" className="object-contain" />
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
