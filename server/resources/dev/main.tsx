import '../css/app.css'
import { createRoot } from 'react-dom/client'
import { setLocale } from '@/i18n'
import { Showcase } from './Showcase'

const params = new URLSearchParams(window.location.search)
const dark = params.get('theme') === 'dark'
document.documentElement.dataset.theme = dark ? 'dark' : 'light'
setLocale(params.get('lang') === 'de' ? 'de' : 'en')
const root = document.getElementById('app')
if (root) {
  createRoot(root).render(
    <Showcase touch={params.get('density') === 'touch'} />,
  )
}
