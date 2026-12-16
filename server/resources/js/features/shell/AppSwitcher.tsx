import type { ReactNode } from 'react'
import { useState } from 'react'
import ButtonBase from '@mui/material/ButtonBase'
import Popover from '@mui/material/Popover'
import Typography from '@mui/material/Typography'
import { useT } from '@/i18n'
import { IconButton } from '@/ui/Button'

export type SwitcherApp = { id: string; href: string; label: string; icon: ReactNode }

type Props = { apps: readonly SwitcherApp[]; current: string }

export function AppSwitcher({ apps, current }: Props) {
  const t = useT()
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  return (
    <>
      <IconButton icon="apps" label={t('app.switcher')} tipAlign="end" onClick={(event) => setAnchor(event.currentTarget)} />
      <Popover
        open={anchor !== null}
        anchorEl={anchor}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{ paper: { role: 'dialog', 'aria-label': t('app.switcher'), sx: { mt: 1, p: 1.5, borderRadius: '28px', width: 328, backgroundColor: 'surfaceContainer' } } }}
      >
        <ul aria-label={t('app.switcher')} style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4, listStyle: 'none', margin: 0, padding: 0 }}>
          {apps.map((app) => (
            <li key={app.id}>
              <ButtonBase
                                href={app.href}
                onClick={() => setAnchor(null)}
                aria-current={app.id === current ? 'page' : undefined}
                sx={{ width: '100%', flexDirection: 'column', gap: 1, p: 1.5, borderRadius: '16px', backgroundColor: app.id === current ? 'secondaryContainer.main' : 'transparent' }}
              >
                {app.icon}
                <Typography variant="body1" component="span">
                  {app.label}
                </Typography>
              </ButtonBase>
            </li>
          ))}
        </ul>
      </Popover>
    </>
  )
}
