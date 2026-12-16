import '@inertiajs/core'
import type { Me } from './api'

declare module '@inertiajs/core' {
  export interface InertiaConfig {
    sharedPageProps: {
      product: string
      me: Me | null
    }
    flashDataType: {
      toast?: string
    }
  }
}
