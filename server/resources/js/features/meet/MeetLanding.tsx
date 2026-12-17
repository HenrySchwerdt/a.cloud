import { Form, router } from '@inertiajs/react'
import type { MeetHome } from '@/types/api'
import { Button } from '@/ui/Button'
import { TextField } from '@/ui/Fields'
import { Page } from '@/ui/Page'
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
    <Page title={t('meet.heading')} lead={t('meet.lead')} width="narrow">
      <div className="mb-8 flex flex-wrap items-start gap-2">
        <Button variant="filled" icon={VideoIcon} onClick={() => router.post('/meet', { title: '', lobby: true })}>
          {t('meet.new')}
        </Button>
        <Form action="/meet/join" method="post" transform={(data) => ({ code: String(data.code ?? '').trim() })} className="flex w-full min-w-0 items-start gap-2 sm:w-auto sm:max-w-96 sm:flex-1">
          {({ errors, processing }) => (
            <>
              <TextField filled name="code" label={t('meet.codeLabel')} aria-label={t('meet.codeLabel')} autoComplete="off" error={codeProblem(t, errors.code)} />
              <Button type="submit" variant="filled" disabled={processing}>
                {t('meet.joinAction')}
              </Button>
            </>
          )}
        </Form>
      </div>
      <RoomList rooms={meet.rooms} />
    </Page>
  )
}
