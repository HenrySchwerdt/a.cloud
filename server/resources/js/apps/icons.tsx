import account from './marks/account.svg'
import admin from './marks/admin.svg'
import calendar from './marks/calendar.svg'
import files from './marks/files.svg'

const icons = { files, calendar, admin, account }

export type AppId = keyof typeof icons

export function AppIcon({ app, size = 40 }: { app: AppId; size?: number }) {
  return <img src={icons[app]} width={size} height={size} alt="" />
}
