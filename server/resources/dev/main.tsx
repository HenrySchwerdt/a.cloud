import '../css/app.css'
import { createRoot } from 'react-dom/client'
import CssBaseline from '@mui/material/CssBaseline'
import { ThemeProvider } from '@mui/material/styles'
import { setLocale } from '@/i18n'
import { theme } from '@/ui/theme'
import { Showcase } from './Showcase'

const params = new URLSearchParams(window.location.search)
const dark = params.get('theme') === 'dark'
document.documentElement.dataset.theme = dark ? 'dark' : 'light'
setLocale(params.get('lang') === 'de' ? 'de' : 'en')
const root = document.getElementById('app')
if (root) {
  createRoot(root).render(
    <ThemeProvider theme={theme} defaultMode={dark ? 'dark' : 'light'} modeStorageKey="acloud.gallery.theme" noSsr>
      <CssBaseline />
      <Showcase touch={params.get('density') === 'touch'} />
    </ThemeProvider>,
  )
}
