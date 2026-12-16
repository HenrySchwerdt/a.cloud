import { forwardRef, type ComponentProps } from 'react'
import { Link } from '@inertiajs/react'

export const RouterLink = forwardRef<unknown, ComponentProps<typeof Link>>(function RouterLink(props, ref) {
  return <Link ref={ref} {...props} />
})
