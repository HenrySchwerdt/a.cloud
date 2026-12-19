import { ImageIcon } from 'lucide-react'
import type { MailImage } from '@/types/api'
import { isActiveHref } from '@/http/href'
import { Frame } from '@/ui/Box'
import { type BlockEnv, remoteUrl } from './env'

function Picture({ image, env }: { image: MailImage; env: BlockEnv }) {
  const src = image.local ?? (env.remote && image.remote ? remoteUrl(env.message, image.remote) : null)
  if (!src) {
    return (
      <Frame tone="dashed" className="inline-flex max-w-full items-center gap-1.5 px-2 py-1 text-sm text-subtle">
        <ImageIcon className="size-4 shrink-0" aria-hidden="true" />
        <span className="truncate">{image.alt}</span>
      </Frame>
    )
  }
  return <img src={src} alt={image.alt} width={image.width ?? undefined} height={image.height ?? undefined} loading="lazy" referrerPolicy="no-referrer" className="inline-block h-auto max-w-full" />
}

export function ImageView({ image, env }: { image: MailImage; env: BlockEnv }) {
  const picture = <Picture image={image} env={env} />
  if (!image.link || !isActiveHref(image.link)) return picture
  return (
    <a href={image.link} target="_blank" rel="noopener noreferrer nofollow" referrerPolicy="no-referrer">
      {picture}
    </a>
  )
}
