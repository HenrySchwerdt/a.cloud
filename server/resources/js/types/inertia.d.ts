import '@inertiajs/core'
import type { Me, NotificationFeed } from './api'

declare module '@inertiajs/core' {
  export interface InertiaConfig {
    sharedPageProps: {
      product: string
      calls: boolean
      me: Me | null
      notifications?: NotificationFeed | null
    }
    flashDataType: {
      toast?: string
    }
  }
}
