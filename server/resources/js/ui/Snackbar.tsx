import { Toaster } from './shadcn/sonner'

export function SnackbarHost() {
  return <Toaster position="top-center" offset={{ top: 56 }} mobileOffset={{ top: 56 }} />
}
