import { Suspense, lazy, type ComponentType } from 'react'
import { Skeleton } from './Skeleton'

export function lazyView<P extends object>(load: () => Promise<ComponentType<P>>): ComponentType<P> {
  const Inner = lazy(() => load().then((component) => ({ default: component })))
  return function LazyView(props: P) {
    return (
      <Suspense fallback={<div className="p-6"><Skeleton rows={6} /></div>}>
        <Inner {...props} />
      </Suspense>
    )
  }
}
