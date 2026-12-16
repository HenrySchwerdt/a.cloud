import { Suspense, useState } from 'react'
import { router } from '@inertiajs/react'
import type { AdminUser, DeletionMode, TeamFolderView } from '@/types/api'
import { useT } from '@/i18n'
import { Button } from '@/ui/Button'
import { Dialog } from '@/ui/Dialog'
import { SelectField } from '@/ui/Fields'
import { DeletionPlan } from './DeletionPlan'

type Props = { user: AdminUser; users: AdminUser[]; teams: TeamFolderView[]; onClose: () => void }

function isMode(value: string): value is DeletionMode {
  return value === 'keep' || value === 'user' || value === 'team'
}

export function DeleteUserDialog({ user, users, teams, onClose }: Props) {
  const t = useT()
  const [mode, setMode] = useState<DeletionMode>('keep')
  const [target, setTarget] = useState<number | ''>('')
  const options = mode === 'user' ? users.filter((other) => other.id !== user.id && !other.isDisabled).map((other) => ({ id: other.id, label: other.displayName })) : teams.map((team) => ({ id: team.id, label: team.name }))
  const ready = mode === 'keep' || target !== ''
  const remove = () =>
    router.delete(`/admin/users/${user.id}`, {
      data: { mode, targetId: mode === 'keep' || target === '' ? null : target },
      preserveScroll: true,
      onSuccess: onClose,
    })
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
      title={t('admin.users.deleteTitle', { name: user.displayName })}
      description={t('admin.users.deleteBody')}
      actions={
        <>
          <Button onClick={onClose}>{t('common.cancel')}</Button>
          <Button variant="danger" disabled={!ready} onClick={remove}>
            {t('admin.users.delete')}
          </Button>
        </>
      }
    >
      <div className="grid gap-4">
        <Suspense fallback={<p className="text-sm text-muted-foreground">{t('common.loading')}</p>}>
          <DeletionPlan id={user.id} />
        </Suspense>
        <SelectField
          label={t('admin.users.fate.title')}
          value={mode}
          onChange={(event) => {
            if (isMode(event.target.value)) {
              setMode(event.target.value)
              setTarget('')
            }
          }}
        >
          <option value="keep">{t('admin.users.fate.keep')}</option>
          <option value="user">{t('admin.users.fate.user')}</option>
          <option value="team">{t('admin.users.fate.team')}</option>
        </SelectField>
        {mode === 'keep' ? null : (
          <SelectField label={t('admin.users.fate.target')} value={target} onChange={(event) => setTarget(Number(event.target.value))}>
            {target === '' ? (
              <option value="" disabled>
                —
              </option>
            ) : null}
            {options.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
              </option>
            ))}
          </SelectField>
        )}
      </div>
    </Dialog>
  )
}
