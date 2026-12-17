import '@inertiajs/core'
import type { Me, NotificationFeed, Preferences, SuiteBadges } from './api'

declare module '@inertiajs/core' {
  export interface InertiaConfig {
    sharedPageProps: {
      product: string
      calls: boolean
      me: Me | null
      notifications?: NotificationFeed | null
      badges?: SuiteBadges | null
      preferences?: Preferences | null
    }
    flashDataType: {
      toast?: string
    }
  }
}
