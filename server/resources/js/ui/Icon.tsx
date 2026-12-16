import { isValidElement, type ReactElement, type ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'

export type { LucideIcon }

export const ICON_STROKE = 1.75

type Props = { icon: LucideIcon; filled?: boolean; size?: number; className?: string }

export function Icon({ icon: Glyph, filled = false, size = 24, className }: Props) {
  return <Glyph size={size} strokeWidth={ICON_STROKE} fill={filled ? 'currentColor' : 'none'} color="currentColor" aria-hidden="true" focusable="false" className={className} style={{ flex: 'none' }} />
}

export function glyph(icon: LucideIcon | ReactElement | undefined, size = 20): ReactNode {
  if (icon === undefined) return null
  return isValidElement(icon) ? icon : <Icon icon={icon} size={size} />
}
