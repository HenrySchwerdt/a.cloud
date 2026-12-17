import { useState, type ReactNode } from 'react'
import { router, usePage } from '@inertiajs/react'
import { useT } from '@/i18n'
import { IconButton } from '@/ui/Button'
import { BAR_SLOT, setNavCloser, slotTarget } from '@/ui/hooks/slot'
import { useLoadOnChange } from '@/ui/hooks/useLoadOnChange'
import { useNavigating } from '@/ui/hooks/useNavigating'
import { useIsPhone, useIsTablet } from '@/ui/hooks/useMediaQuery'
import { Sheet, SheetContent, SheetTitle } from '@/ui/shadcn/sheet'
import { Brand } from './Brand'
import { InstanceMark } from './InstanceMark'
import { AppSwitcher, type SwitcherApp } from './AppSwitcher'
import { BottomNav, type BottomItem } from './BottomNav'
import { BarEnd, SkipLink, TopBar } from './Header'
import { BarActions } from './BarActions'
import { CreateMenu } from './CreateMenu'
import { Overlays } from './Overlays'
import { UserMenu } from './UserMenu'
import { MenuIcon, SettingsIcon } from 'lucide-react'

type Props = {
  app: SwitcherApp
  apps: readonly SwitcherApp[]
  nav: ReactNode
  contribute?: ReactNode
  search?: ReactNode
  bottomItems?: readonly BottomItem[]
  fab?: boolean
  children: ReactNode
}

export function Shell({ app, apps, nav, contribute, search, bottomItems, fab, children }: Props) {
  const t = useT()
  const { url, props } = usePage()
  const wide = !useIsTablet()
  const phone = useIsPhone()
  const [openAt, setOpenAt] = useState<string | null>(null)
  const [collapsed, setCollapsed] = useState(false)
  const drawerOpen = openAt === url
  useLoadOnChange('nav-closer', () => setNavCloser(() => setOpenAt(null)))
  const navigating = useNavigating()
  const me = props.me
  const sidebar = (
    <>
      {nav}
    </>
  )
  return (
    <div data-app={app.id} className="flex h-dvh flex-col bg-background text-foreground">
      <SkipLink />
      <TopBar busy={navigating}>
        <IconButton icon={MenuIcon} label={t('app.menu')} onClick={() => (wide ? setCollapsed(!collapsed) : setOpenAt(drawerOpen ? null : url))} aria-expanded={wide ? !collapsed : drawerOpen} tipAlign="start" />
        <InstanceMark />
        {phone ? null : <Brand icon={app.icon} name={app.label} href={app.href} />}
        <div className="flex max-w-140 min-w-0 flex-1 empty:hidden">{search}</div>
        <div ref={slotTarget(BAR_SLOT)} className="flex min-w-0 flex-1 items-center gap-1 empty:hidden" />
        <BarEnd>
          {me ? <BarActions /> : null}
          {me && !phone && app.id !== 'calendar' ? <IconButton icon={SettingsIcon} label={t('app.settings')} onClick={() => router.visit('/account')} /> : null}
          {me ? <AppSwitcher apps={apps} current={app.id} counts={{ mail: props.badges?.mail ?? 0, chat: props.badges?.chat ?? 0 }} /> : null}
          {me ? <UserMenu me={me} /> : null}
        </BarEnd>
      </TopBar>
      <div className="group/body flex min-h-0 flex-1">
        {wide && !collapsed ? (
          <aside data-tw className="flex w-sidebar shrink-0 flex-col gap-2 overflow-y-auto border-r border-border bg-sidebar p-2 pb-4 group-has-data-full-page-editor/body:hidden">
            {sidebar}
          </aside>
        ) : null}
        {wide ? null : (
          <Sheet open={drawerOpen} onOpenChange={(open) => setOpenAt(open ? url : null)}>
            <SheetContent side="left" aria-describedby={undefined} className="gap-2 overflow-y-auto rounded-r-lg p-2 pb-4">
              <SheetTitle className="sr-only">{app.label}</SheetTitle>
              {sidebar}
            </SheetContent>
          </Sheet>
        )}
        <main id="main" tabIndex={-1} className="min-h-0 min-w-0 flex-1 overflow-hidden bg-background outline-none">
          {children}
        </main>
      </div>
      {phone && bottomItems ? <BottomNav items={bottomItems} label={t('app.bottomNav')} /> : null}
      {me ? <Overlays /> : null}
      {contribute}
      {phone && fab ? (
        <div className="fixed right-4 bottom-22 z-1050">
          <CreateMenu variant="fab" />
        </div>
      ) : null}
    </div>
  )
}
