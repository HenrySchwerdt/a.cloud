import { Form } from '@inertiajs/react'
import type { MeetHome } from '@/types/api'
import { Button } from '@/ui/Button'
import { TextField } from '@/ui/Fields'
import { Page } from '@/ui/Page'
import { NewMeetingAction } from './NewMeetingAction'
import { RoomList } from './RoomList'
import { useMeetT } from './messages'

function codeProblem(t: ReturnType<typeof useMeetT>, problem: string | undefined): string | null {
  if (!problem) return null
  return problem === 'code_unknown' ? t('meet.codeUnknown') : t('meet.codeInvalid')
}

export function MeetLanding({ meet }: { meet: MeetHome }) {
  const t = useMeetT()
  return (
    <Page title={t('meet.heading')} lead={t('meet.lead')} width="narrow">
      <div className="mb-8 grid gap-6 sm:grid-cols-2">
        <section className="flex flex-col items-start gap-3 rounded-md border border-border p-4">
          <h2 className="text-base font-semibold">{t('meet.landing.start')}</h2>
          <NewMeetingAction variant="raised" />
        </section>
        <section className="flex flex-col gap-3 rounded-md border border-border p-4">
          <h2 className="text-base font-semibold">{t('meet.landing.join')}</h2>
          <Form action="/meet/join" method="post" transform={(data) => ({ code: String(data.code ?? '').trim() })} className="flex items-start gap-2">
            {({ errors, processing }) => (
              <>
                <TextField name="code" label={t('meet.codeLabel')} autoComplete="off" error={codeProblem(t, errors.code)} />
                <Button type="submit" variant="filled" className="mt-5" disabled={processing}>
                  {t('meet.joinAction')}
                </Button>
              </>
            )}
          </Form>
        </section>
      </div>
      <RoomList rooms={meet.rooms} />
    </Page>
  )
}
