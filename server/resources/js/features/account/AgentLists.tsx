import { router } from '@inertiajs/react'
import { StatusChip } from '@/ui/kit'
import List from '@mui/material/List'
import ListItem from '@mui/material/ListItem'
import ListItemIcon from '@mui/material/ListItemIcon'
import ListItemText from '@mui/material/ListItemText'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableRow from '@mui/material/TableRow'
import Typography from '@mui/material/Typography'
import type { AgentCallView, AgentTokenView } from '@/types/api'
import { useFormat, useT } from '@/i18n'
import { Button } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { Card } from './AccountPage'
import { KeyRoundIcon } from 'lucide-react'

export function AgentLists({ tokens, calls }: { tokens: AgentTokenView[]; calls: AgentCallView[] }) {
  const t = useT()
  const format = useFormat()
  return (
    <>
      <Card title={t('account.agents.tokens')}>
        {tokens.length === 0 ? (
          <Typography variant="body2" color="text.secondary">
            {t('account.agents.none')}
          </Typography>
        ) : (
          <List disablePadding>
            {tokens.map((token) => (
              <ListItem
                key={token.id}
                disableGutters
                secondaryAction={
                  token.revokedAt === null ? (
                    <Button variant="text" onClick={() => router.delete(`/account/agents/${token.id}`, { preserveScroll: true })}>
                      {t('account.agents.revoke', { name: token.name })}
                    </Button>
                  ) : (
                    <StatusChip label={t('account.agents.revoked')} />
                  )
                }
              >
                <ListItemIcon>
                  <Icon icon={KeyRoundIcon} size={24} />
                </ListItemIcon>
                <ListItemText
                  primary={token.name}
                  secondary={`${token.scopes.join(', ')} · ${token.folders.map((folder) => folder.name).join(', ')} · ${t('account.agents.expires')} ${format.date(token.expiresAt)}`}
                />
              </ListItem>
            ))}
          </List>
        )}
      </Card>
      <Card title={t('account.agents.calls')}>
        {calls.length === 0 ? (
          <Typography variant="body2" color="text.secondary">
            {t('account.agents.noCalls')}
          </Typography>
        ) : (
          <Table aria-label={t('account.agents.calls')}>
            <TableBody>
              {calls.map((call) => (
                <TableRow key={call.id}>
                  <TableCell sx={{ whiteSpace: 'nowrap', color: 'text.secondary' }}>{format.dateTime(call.createdAt)}</TableCell>
                  <TableCell>{call.agentName}</TableCell>
                  <TableCell>{call.summary || call.tool}</TableCell>
                  <TableCell>
                    <StatusChip label={call.outcome} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
    </>
  )
}
