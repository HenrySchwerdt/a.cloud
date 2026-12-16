import { useReducer, useRef, type KeyboardEvent, type ReactNode } from 'react'
import type { MailAttachmentView, MailComposeFields, MailSenderView } from '@/types/api'
import { HttpFailure } from '@/http/client'
import { IconButton } from '@/ui/Button'
import { SelectField } from '@/ui/Fields'
import { FilePicker } from '@/ui/FilePicker'
import { notify, notifyError } from '@/ui/hooks/snackbar'
import { InlineInput, TagChip } from '@/ui/kit'
import { cn } from '@/ui/shadcn/utils'
import { Button } from '@/ui/Button'
import { composeForm, mailApi } from '../data/mailApi'
import { addressList, type ComposeInit } from '../model/compose'
import { reload } from '../model/nav'
import { useMailT, type MailKey } from '../messages'
import { closeCompose, toggleLarge, toggleMinimized } from '../state/compose'
import { MaximizeIcon, MinimizeIcon, MinusIcon, PaperclipIcon, SendIcon, Trash2Icon, XIcon } from 'lucide-react'

type Form = {
  from: string
  to: string
  cc: string
  bcc: string
  subject: string
  body: string
  files: File[]
  kept: MailAttachmentView[]
  extra: boolean
  busy: boolean
  touched: boolean
}

function start(init: ComposeInit): Form {
  const { from, to, cc, bcc, subject, body, kept } = init
  return { from, to, cc, bcc, subject, body, files: [], kept, extra: Boolean(cc || bcc), busy: false, touched: false }
}

function merge(form: Form, change: Partial<Form>): Form {
  return { ...form, ...change }
}

type Props = { init: ComposeInit; senders: MailSenderView[]; large: boolean; minimized: boolean }

const ERRORS: Record<string, MailKey> = {
  address: 'mail.error.address',
  not_yours: 'mail.error.notYours',
  undeliverable: 'mail.error.undeliverable',
  too_large: 'mail.error.tooLarge',
  recipients: 'mail.error.recipients',
  too_many_recipients: 'mail.error.recipients',
}

function errorText(cause: unknown, t: ReturnType<typeof useMailT>): string {
  if (!(cause instanceof HttpFailure)) return t('mail.error.network')
  const key = ERRORS[cause.code]
  return t(key ?? 'mail.error.network')
}

const FRAME = 'fixed inset-0 z-30 flex flex-col border border-border bg-popover shadow-lg md:inset-auto md:right-6 md:bottom-0 md:w-panel md:rounded-t-lg'

function Row({ label, value, onChange, trailing }: { label: string; value: string; onChange: (value: string) => void; trailing?: ReactNode }) {
  return (
    <div className="border-b border-border">
      <InlineInput variant="plain" label={label} value={value} onChange={(event) => onChange(event.target.value)} startIcon={<span className="w-12 shrink-0 -translate-y-1 text-base text-subtle">{label}</span>} endAdornment={trailing} />
    </div>
  )
}

export function ComposeWindow({ init, senders, large, minimized }: Props) {
  const t = useMailT()
  const picker = useRef<HTMLInputElement>(null)
  const [form, patch] = useReducer(merge, init, start)
  const { from, to, cc, bcc, subject, body, files, kept, extra, busy, touched } = form
  const draft = init.draft
  const edit = (change: Partial<Form>) => patch({ ...change, touched: true })
  const fields = (): MailComposeFields => ({
    from,
    to: addressList(to),
    cc: addressList(cc),
    bcc: addressList(bcc),
    subject,
    body,
    replyTo: init.replyTo,
    source: init.source,
    keep: kept.map((item) => item.index),
    draft,
  })
  const fail = (cause: unknown) => notifyError(errorText(cause, t))
  const send = async () => {
    patch({ busy: true })
    try {
      await mailApi.send(composeForm(fields(), files))
      closeCompose()
      notify(t('mail.sent'))
      reload()
    } catch (cause) {
      fail(cause)
      patch({ busy: false })
    }
  }
  const close = async () => {
    if (!touched) return closeCompose()
    patch({ busy: true })
    try {
      await mailApi.saveDraft(composeForm(fields(), files))
      notify(t('mail.draft.saved'))
      closeCompose()
      reload()
    } catch (cause) {
      fail(cause)
      patch({ busy: false })
    }
  }
  const discard = async () => {
    if (draft) await mailApi.move({ mailboxId: draft.mailboxId, uids: [draft.uid], threadId: null, to: 'delete' }).catch(fail)
    closeCompose()
    reload()
  }
  const onKey = (event: KeyboardEvent) => {
    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') void send()
    if (event.key === 'Escape') void close()
  }
  return (
    <div role="dialog" aria-label={t('mail.compose')} onKeyDown={onKey} className={cn(FRAME, large ? 'md:inset-10 md:w-auto md:rounded-lg' : 'md:h-140', minimized && 'md:h-auto')}>
      <header className="flex h-control shrink-0 items-center gap-1 border-b border-border bg-muted px-3 md:rounded-t-lg">
        <h2 className="min-w-0 flex-1 truncate text-base font-semibold">{subject || t('mail.compose.new')}</h2>
        <IconButton small icon={MinusIcon} label={t('mail.compose.minimize')} onClick={toggleMinimized} />
        <IconButton small icon={large ? MinimizeIcon : MaximizeIcon} label={t('mail.compose.enlarge')} onClick={toggleLarge} />
        <IconButton small icon={XIcon} label={t('mail.compose.close')} disabled={busy} onClick={() => void close()} />
      </header>
      {minimized ? null : (
        <>
          <div className="scroll-thin flex min-h-0 flex-1 flex-col overflow-y-auto">
            {senders.length > 1 ? (
              <div className="border-b border-border px-2 py-1">
                <SelectField label={t('mail.from')} value={from} onChange={(event) => edit({ from: event.target.value })}>
                  {senders.map((sender) => (
                    <option key={sender.address} value={sender.address}>
                      {sender.name} &lt;{sender.address}&gt;
                    </option>
                  ))}
                </SelectField>
              </div>
            ) : null}
            <Row label={t('mail.to')} value={to} onChange={(value) => edit({ to: value })} trailing={extra ? null : <Button variant="text" compact onClick={() => patch({ extra: true })}>{t('mail.ccBcc')}</Button>} />
            {extra ? (
              <>
                <Row label={t('mail.cc')} value={cc} onChange={(value) => edit({ cc: value })} />
                <Row label={t('mail.bcc')} value={bcc} onChange={(value) => edit({ bcc: value })} />
              </>
            ) : null}
            <Row label={t('mail.subject')} value={subject} onChange={(value) => edit({ subject: value })} />
            <InlineInput multiline variant="plain" label={t('mail.body')} value={body} onChange={(event) => edit({ body: event.target.value })} height={240} autoFocus={Boolean(init.to)} />
            {kept.length + files.length > 0 ? (
              <ul className="m-0 flex list-none flex-wrap gap-1 px-3 pb-2">
                {kept.map((item) => (
                  <li key={`k${item.index}`}>
                    <TagChip label={item.name} onDelete={() => edit({ kept: kept.filter((other) => other.index !== item.index) })} />
                  </li>
                ))}
                {files.map((file, at) => (
                  <li key={`f${at}`}>
                    <TagChip label={file.name} onDelete={() => edit({ files: files.filter((_, index) => index !== at) })} />
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
          <footer className="flex h-toolbar shrink-0 items-center gap-1 border-t border-border px-3">
            <Button variant="filled" icon={SendIcon} disabled={busy} onClick={() => void send()}>
              {t('mail.send')}
            </Button>
            <FilePicker ref={picker} multiple onFiles={(list) => edit({ files: [...files, ...Array.from(list)] })} />
            <IconButton icon={PaperclipIcon} label={t('mail.attach')} onClick={() => picker.current?.click()} />
            <span className="flex-1" />
            <IconButton icon={Trash2Icon} label={t('mail.discard')} onClick={() => void discard()} />
          </footer>
        </>
      )}
    </div>
  )
}
