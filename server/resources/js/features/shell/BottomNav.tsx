import BottomNavigation from '@mui/material/BottomNavigation'
import BottomNavigationAction from '@mui/material/BottomNavigationAction'
import Paper from '@mui/material/Paper'
import { Icon, type IconName } from '@/ui/Icon'

export type BottomItem = { href: string; icon: IconName; label: string; active: boolean }

export function BottomNav({ items, label }: { items: readonly BottomItem[]; label: string }) {
  const index = items.findIndex((item) => item.active)
  return (
    <Paper component="nav" aria-label={label} elevation={0} sx={{ borderRadius: 0, backgroundColor: 'surfaceContainer', paddingBottom: 'env(safe-area-inset-bottom)' }}>
      <BottomNavigation showLabels value={index} sx={{ height: 64, backgroundColor: 'transparent' }}>
        {items.map((item) => (
          <BottomNavigationAction
            key={item.href}
                        href={item.href}
           
            label={item.label}
            icon={<Icon name={item.icon} filled={item.active} />}
            aria-current={item.active ? 'page' : undefined}
            sx={{ minWidth: 0, '&.Mui-selected': { color: 'text.primary' } }}
          />
        ))}
      </BottomNavigation>
    </Paper>
  )
}
