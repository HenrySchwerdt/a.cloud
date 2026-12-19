import { lazyView } from '@/ui/lazyView'

export const SettingsDialog = lazyView(() => import('../ui/SettingsDialog').then((m) => m.SettingsDialog), null)
export const FindTimePanel = lazyView(() => import('../ui/FindTimePanel').then((m) => m.FindTimePanel), null)
export const AgendaView = lazyView(() => import('./AgendaView').then((m) => m.AgendaView), null)
export const MonthView = lazyView(() => import('./MonthView').then((m) => m.MonthView), null)
export const YearView = lazyView(() => import('./YearView').then((m) => m.YearView), null)
export const PageDialogs = lazyView(() => import('./PageDialogs').then((m) => m.PageDialogs), null)
