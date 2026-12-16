import { copyText } from '@/ui/hooks/clipboard'
import { useReducer, type FormEvent } from 'react'
import { router } from '@inertiajs/react'
import Box from '@mui/material/Box'
import { Checkbox, TextField } from '@/ui/Fields'
import { MultiSelectField } from '@/ui/kit'
import Typography from '@mui/material/Typography'
import type { AgentCallView, AgentFolderOption, AgentTokenView, CreatedAgentToken } from '@/types/api'
import { httpApi } from '@/http/client'
import { useFormat, useT } from '@/i18n'
import { failureText } from '@/i18n/serverErrors'
import { Button } from '@/ui/Button'
import { Dialog } from '@/ui/Dialog'
import { AccountPage, Card } from './AccountPage'
import { AgentLists } from './AgentLists'
import { CopyIcon } from 'lucide-react'

type Props = { tokens: AgentTokenView[]; calls: AgentCallView[]; folders: AgentFolderOption[]; endpoint: string }

function folderIds(data: FormData): number[] {
  return String(data.get('folders') ?? '')
    .split(',')
    .map(Number)
    .filter((id) => Number.isInteger(id) && id > 0)
}

export function AgentsView({ tokens, calls, folders, endpoint }: Props) {
  const t = useT()
  const format = useFormat()
  const [state, patch] = useReducer(
    (previous: { created: CreatedAgentToken | null; error: string | null; folders: string[] }, next: Partial<{ created: CreatedAgentToken | null; error: string | null; folders: string[] }>) => ({ ...previous, ...next }),
    { created: null, error: null, folders: [] },
  )
  const { created, error } = state

  function create(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    httpApi
      .createAgentToken({
        name: String(data.get('name') ?? '').trim(),
        write: data.get('write') !== null,
        folderIds: folderIds(data),
        days: Number(data.get('days') ?? 30),
      })
      .then(
        (result) => {
          patch({ created: result, error: null, folders: [] })
          form.reset()
          router.reload({ only: ['tokens'] })
        },
        (failure) => patch({ error: failureText(t, failure) }),
      )
  }

  return (
    <AccountPage title={t('account.agents.title')} lead={t('account.agents.lead')}>
      <Card title={t('account.agents.create')}>
        <Box component="form" onSubmit={create} sx={{ display: 'grid', gap: 2 }}>
          <TextField name="name" label={t('account.agents.name')} required helper={t('account.agents.nameHint')} />
          <MultiSelectField label={t('account.agents.folders')} name="folders" value={state.folders} onChange={(next) => patch({ folders: next })}
            options={folders.map((folder) => ({ id: String(folder.id), label: folder.name }))} />
          <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
            <Checkbox disabled defaultChecked label={t('account.agents.read')} />
            <Checkbox name="write" label={t('account.agents.write')} />
          </Box>
          <TextField name="days" type="number" label={t('account.agents.days')} defaultValue={30} />
          {error ? (
            <Typography variant="body2" color="error" role="alert">
              {error}
            </Typography>
          ) : null}
          <Box>
            <Button type="submit" variant="filled">
              {t('account.agents.create')}
            </Button>
          </Box>
        </Box>
      </Card>
      <AgentLists tokens={tokens} calls={calls} />
      <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
        {t('account.agents.endpoint', { url: endpoint })}
      </Typography>
      {created ? (
        <Dialog
          open
          onOpenChange={(open) => (open ? undefined : patch({ created: null }))}
          title={t('account.agents.secretTitle', { name: created.token.name })}
          description={t('account.agents.secretBody', { date: format.date(created.token.expiresAt) })}
          actions={
            <>
              <Button variant="tonal" icon={CopyIcon} onClick={() => void copyText(created.secret)}>
                {t('account.apps.secret.copy')}
              </Button>
              <Button variant="filled" onClick={() => patch({ created: null })}>
                {t('common.close')}
              </Button>
            </>
          }
        >
          <TextField value={created.secret} readOnly onChange={() => undefined} label={t('account.agents.secret')} />
        </Dialog>
      ) : null}
    </AccountPage>
  )
}
