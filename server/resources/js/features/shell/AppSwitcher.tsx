import type { ReactNode } from 'react'
import { useState } from 'react'
import { Pressable, Surface } from '@/ui/kit'
import Typography from '@mui/material/Typography'
import { useT } from '@/i18n'
import { IconButton } from '@/ui/Button'
import { LayoutGridIcon } from 'lucide-react'

export type SwitcherApp = { id: string; href: string; label: string; icon: ReactNode }

type Props = { apps: readonly SwitcherApp[]; current: string }

export function AppSwitcher({ apps, current }: Props) {
  const t = useT()
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  return (
    <>
      <IconButton icon={LayoutGridIcon} label={t('app.switcher')} tipAlign="end" onClick={(event) => setAnchor(event.currentTarget)} />
      <Surface open={anchor !== null} anchor={anchor} onClose={() => setAnchor(null)} placement="bottom-end" label={t('app.switcher')} width={328} padding={12} rounded>
        <ul aria-label={t('app.switcher')} style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4, listStyle: 'none', margin: 0, padding: 0 }}>
          {apps.map((app) => (
            <li key={app.id}>
              <Pressable
                                href={app.href}
                onClick={() => setAnchor(null)}
                aria-current={app.id === current ? 'page' : undefined}
                sx={{ width: '100%', flexDirection: 'column', gap: 0.75, p: 1.5, borderRadius: 2, backgroundColor: app.id === current ? 'secondaryContainer.main' : 'transparent' }}
              >
                {app.icon}
                <Typography variant="subtitle2" component="span">
                  {app.label}
                </Typography>
              </Pressable>
            </li>
          ))}
        </ul>
      </Surface>
    </>
  )
}
