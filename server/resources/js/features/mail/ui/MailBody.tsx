import { ImageIcon } from 'lucide-react'
import { useState } from 'react'
import type { MailBody as Body, MailRef } from '@/types/api'
import { Frame } from '@/ui/Box'
import { Button } from '@/ui/Button'
import { useResolvedTheme } from '@/ui/hooks/useResolvedTheme'
import { SURFACE } from './blocks/contrast'
import { useMailT } from '../messages'
import { BlockList } from './blocks/BlockList'

export function MailBody({ body, message }: { body: Body; message: MailRef }) {
  const t = useMailT()
  const theme = useResolvedTheme()
  const [remote, setRemote] = useState(false)
  return (
    <div className="flex flex-col gap-2">
      {body.remoteImages > 0 && !remote ? (
        <Frame tone="muted" className="flex items-center gap-2 px-3 py-1.5 text-sm text-muted-foreground">
          <ImageIcon className="size-4 shrink-0" />
          <span className="flex-1">{t('mail.images.blocked')}</span>
          <Button compact variant="outlined" onClick={() => setRemote(true)}>
            {t('mail.images.show')}
          </Button>
        </Frame>
      ) : null}
      <BlockList blocks={body.blocks} env={{ theme, background: SURFACE[theme], remote, message }} />
    </div>
  )
}
