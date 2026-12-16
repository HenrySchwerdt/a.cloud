import { Button } from '@/ui/Button'
import { useProjectsT } from '../messages'
import { openCreate } from '../state/create'

export function CreateButton({ variant }: { variant: 'raised' | 'fab' }) {
  const t = useProjectsT()
  return (
    <Button variant={variant} icon="add" onClick={() => openCreate()}>
      {t('prj.issue.create')}
    </Button>
  )
}
