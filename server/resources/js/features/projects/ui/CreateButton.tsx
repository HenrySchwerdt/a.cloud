import { Button } from '@/ui/Button'
import { useProjectsT } from '../messages'
import { openCreate } from '../state/create'
import { PlusIcon } from 'lucide-react'

export function CreateButton({ variant }: { variant: 'raised' | 'fab' }) {
  const t = useProjectsT()
  return (
    <Button variant={variant} icon={PlusIcon} onClick={() => openCreate()}>
      {t('prj.issue.create')}
    </Button>
  )
}
