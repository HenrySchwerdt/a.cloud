import '@inertiajs/core'
import type { Me } from './api'

declare module '@inertiajs/core' {
  export interface InertiaConfig {
    sharedPageProps: {
      product: string
      calls: boolean
      me: Me | null
    }
    flashDataType: {
      toast?: string
    }
  }
}
