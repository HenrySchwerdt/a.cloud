import { Form, router } from '@inertiajs/react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import type { MeetHome } from '@/types/api'
import { Button } from '@/ui/Button'
import { TextField } from '@/ui/Fields'
import { RoomList } from './RoomList'
import { useMeetT } from './messages'
import { VideoIcon } from 'lucide-react'

function codeProblem(t: ReturnType<typeof useMeetT>, problem: string | undefined): string | null {
  if (!problem) return null
  return problem === 'code_unknown' ? t('meet.codeUnknown') : t('meet.codeInvalid')
}

export function MeetLanding({ meet }: { meet: MeetHome }) {
  const t = useMeetT()
  return (
    <Box className="scroll-thin" sx={{ height: '100%', overflowY: 'auto', px: { xs: 2, md: 4 }, py: { xs: 3, md: 6 } }}>
      <Box sx={{ maxWidth: 840, mx: 'auto' }}>
        <Typography variant="h4" component="h1" sx={{ mb: 1 }}>
          {t('meet.heading')}
        </Typography>
        <Typography color="text.secondary" sx={{ mb: 4 }}>
          {t('meet.lead')}
        </Typography>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'flex-start', mb: 6 }}>
          <Button variant="filled" icon={VideoIcon} onClick={() => router.post('/meet', { title: '', lobby: true })}>
            {t('meet.new')}
          </Button>
          <Form action="/meet/join" method="post" transform={(data) => ({ code: String(data.code ?? '').trim() })}>
            {({ errors, processing }) => (
              <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-start' }}>
                <Box sx={{ width: { xs: 220, sm: 300 } }}>
                  <TextField name="code" label={t('meet.codeLabel')} autoComplete="off" error={codeProblem(t, errors.code)} />
                </Box>
                <Button type="submit" variant="tonal" disabled={processing} style={{ height: 56 }}>
                  {t('meet.joinAction')}
                </Button>
              </Box>
            )}
          </Form>
        </Box>
        <RoomList rooms={meet.rooms} />
      </Box>
    </Box>
  )
}
