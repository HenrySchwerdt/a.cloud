import { useContactsT } from '../messages'

export function Loading() {
  const t = useContactsT()
  return (
    <p role="status" className="px-6 py-6 text-sm text-muted-foreground">
      {t('con.loading')}
    </p>
  )
}
