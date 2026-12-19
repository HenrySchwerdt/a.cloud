import { Suspense, lazy, type ComponentType, type ReactNode } from 'react'
import { Skeleton } from './Skeleton'

export function lazyView<P extends object>(
  load: () => Promise<ComponentType<P>>,
  fallback: ReactNode = <div className="p-6"><Skeleton rows={6} /></div>,
): ComponentType<P> {
  const Inner = lazy(() => load().then((component) => ({ default: component })))
  return function LazyView(props: P) {
    return (
      <Suspense fallback={fallback}>
        <Inner {...props} />
      </Suspense>
    )
  }
}
