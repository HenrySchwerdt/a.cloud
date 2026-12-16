import { copyText } from '@/ui/hooks/clipboard'
import { useState, type FormEvent } from 'react'
import { router } from '@inertiajs/react'
import Box from '@mui/material/Box'
import Checkbox from '@mui/material/Checkbox'
import FormControl from '@mui/material/FormControl'
import FormControlLabel from '@mui/material/FormControlLabel'
import InputLabel from '@mui/material/InputLabel'
import MenuItem from '@mui/material/MenuItem'
import Select from '@mui/material/Select'
import Typography from '@mui/material/Typography'
import type { AgentCallView, AgentFolderOption, AgentTokenView, CreatedAgentToken } from '@/types/api'
import { httpApi } from '@/http/client'
import { useFormat, useT } from '@/i18n'
import { failureText } from '@/i18n/serverErrors'
import { Button } from '@/ui/Button'
import { Dialog } from '@/ui/Dialog'
import { TextField } from '@/ui/Fields'
import { AccountPage, Card } from './AccountPage'
import { AgentLists } from './AgentLists'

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
  const [created, setCreated] = useState<CreatedAgentToken | null>(null)
  const [error, setError] = useState<string | null>(null)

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
          setCreated(result)
          setError(null)
          form.reset()
          router.reload({ only: ['tokens'] })
        },
        (failure) => setError(failureText(t, failure)),
      )
  }

  return (
    <AccountPage title={t('account.agents.title')} lead={t('account.agents.lead')}>
      <Card title={t('account.agents.create')}>
        <Box component="form" onSubmit={create} sx={{ display: 'grid', gap: 2 }}>
          <TextField name="name" label={t('account.agents.name')} required helper={t('account.agents.nameHint')} />
          <FormControl>
            <InputLabel>{t('account.agents.folders')}</InputLabel>
            <Select multiple name="folders" label={t('account.agents.folders')} defaultValue={[]}>
              {folders.map((folder) => (
                <MenuItem key={folder.id} value={folder.id}>
                  {folder.name}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
            <FormControlLabel control={<Checkbox disabled defaultChecked />} label={t('account.agents.read')} />
            <FormControlLabel control={<Checkbox name="write" />} label={t('account.agents.write')} />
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
          onOpenChange={(open) => (open ? undefined : setCreated(null))}
          title={t('account.agents.secretTitle', { name: created.token.name })}
          description={t('account.agents.secretBody', { date: format.date(created.token.expiresAt) })}
          actions={
            <>
              <Button variant="tonal" icon="content_copy" onClick={() => void copyText(created.secret)}>
                {t('account.apps.secret.copy')}
              </Button>
              <Button variant="filled" onClick={() => setCreated(null)}>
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
