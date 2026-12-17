import type { ImgHTMLAttributes } from 'react'
import { cn } from './shadcn/utils'

export function Thumbnail({ className, alt = '', ...props }: ImgHTMLAttributes<HTMLImageElement>) {
  return <img data-slot="thumbnail" alt={alt} className={cn('block size-full object-cover ring-1 ring-inset ring-border dark:brightness-80', className)} {...props} />
}
