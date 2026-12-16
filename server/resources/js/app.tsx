import '../css/app.css'
import createCache from '@emotion/cache'
import { CacheProvider } from '@emotion/react'
import { createInertiaApp, router } from '@inertiajs/react'
import CssBaseline from '@mui/material/CssBaseline'
import { ThemeProvider } from '@mui/material/styles'
import { tNow } from '@/i18n'
import { SnackbarHost } from '@/ui/Snackbar'
import { ConfirmHost } from '@/confirmHost'
import { cspNonce } from '@/ui/hooks/csp'
import { theme } from '@/ui/theme'
import { notifyError } from '@/ui/hooks/snackbar'

const cache = createCache({ key: 'mui', nonce: cspNonce, prepend: true })

router.on('httpException', (event) => {
  event.preventDefault()
  notifyError(tNow(event.detail.response.status === 403 ? 'error.forbidden' : 'error.generic'))
})

router.on('before', (event) => {
  if (event.detail.visit.method !== 'get') router.flushAll()
})

router.on('networkError', () => notifyError(tNow('error.network')))

void createInertiaApp({
  progress: false,
  withApp: (app) => (
    <CacheProvider value={cache}>
      <ThemeProvider theme={theme} disableTransitionOnChange modeStorageKey="acloud.theme" noSsr>
        <CssBaseline />
        {app}
        <SnackbarHost />
        <ConfirmHost />
      </ThemeProvider>
    </CacheProvider>
  ),
})
