import { Suspense, lazy } from 'react'
import { useUploads } from './uploads'

const Card = lazy(() => import('./UploadCard').then((module) => ({ default: module.UploadCard })))

export function UploadCard() {
  const items = useUploads()
  if (items.length === 0) return null
  return (
    <Suspense fallback={null}>
      <Card />
    </Suspense>
  )
}
