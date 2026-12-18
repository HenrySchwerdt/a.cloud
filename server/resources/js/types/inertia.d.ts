import '@inertiajs/core'
import type { InstanceInfo, Me, NotificationFeed, Preferences, SuiteBadges } from './api'

declare module '@inertiajs/core' {
  export interface InertiaConfig {
    sharedPageProps: {
      product: string
      calls: boolean
      aiEnabled?: boolean
      instance?: InstanceInfo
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
