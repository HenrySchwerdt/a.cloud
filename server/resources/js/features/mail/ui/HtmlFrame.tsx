import { useState } from 'react'
import { withQuery } from '@/http/url'
import type { MailRef } from '@/types/api'

const SANDBOX = 'allow-same-origin allow-popups allow-popups-to-escape-sandbox'
const MIN_HEIGHT = 48

export function bodyUrl(ref: MailRef, images: boolean): string {
  return withQuery(`/mail/messages/${ref.mailboxId}/${ref.uid}/body`, { images: images ? 1 : undefined })
}

export function HtmlFrame({ message, images, title }: { message: MailRef; images: boolean; title: string }) {
  const [height, setHeight] = useState(MIN_HEIGHT)
  return (
    <iframe
      key={images ? 'images' : 'plain'}
      title={title}
      src={bodyUrl(message, images)}
      sandbox={SANDBOX}
      referrerPolicy="no-referrer"
      loading="lazy"
      onLoad={(event) => {
        const frame = event.currentTarget.contentDocument
        if (frame?.body) setHeight(Math.max(frame.documentElement.scrollHeight, frame.body.scrollHeight, frame.body.offsetHeight, MIN_HEIGHT))
      }}
      className="block w-full rounded-md border border-border bg-white"
      style={{ height }}
    />
  )
}
