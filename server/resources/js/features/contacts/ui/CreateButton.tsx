import { router, usePage } from '@inertiajs/react'
import type { AddressBookView } from '@/types/api'
import { Button } from '@/ui/Button'
import { useContactsT } from '../messages'
import { hrefOf, viewOf } from '../model/route'
import { PlusIcon } from 'lucide-react'

export function CreateButton({ variant }: { variant: 'raised' | 'fab' }) {
  const t = useContactsT()
  const { props, url } = usePage<{ books?: AddressBookView[] }>()
  const writable = props.books?.filter((entry) => entry.rights.mayWrite) ?? []
  const book = (writable.find((entry) => entry.isDefault) ?? writable[0])?.id ?? null
  if (writable.length === 0 || (variant === 'fab' && viewOf(url).kind !== 'list')) return null
  return (
    <Button variant={variant} icon={PlusIcon} onClick={() => router.push({ url: hrefOf({ kind: 'new', book }), preserveState: true })}>
      {t('con.create')}
    </Button>
  )
}
