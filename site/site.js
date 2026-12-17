const root = document.documentElement
const saved = (() => { try { return localStorage.getItem('theme') } catch { return null } })()
if (saved) root.dataset.theme = saved
document.querySelector('[data-theme-toggle]')?.addEventListener('click', () => {
  const dark = root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches
  root.dataset.theme = dark ? 'light' : 'dark'
  try { localStorage.setItem('theme', root.dataset.theme) } catch { return }
})
const tabs = [...document.querySelectorAll('[role=tab]')]
function show(tab, focus) {
  for (const other of tabs) {
    const on = other === tab
    other.setAttribute('aria-selected', String(on))
    other.tabIndex = on ? 0 : -1
    document.getElementById(other.getAttribute('aria-controls')).hidden = !on
  }
  if (focus) tab.focus()
}
tabs.forEach((tab, index) => {
  tab.addEventListener('click', () => show(tab))
  tab.addEventListener('keydown', (event) => {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key]
    if (!step) return
    event.preventDefault()
    show(tabs[(index + step + tabs.length) % tabs.length], true)
  })
})
for (const block of document.querySelectorAll('pre')) {
  const text = block.textContent
  const button = document.createElement('button')
  button.className = 'btn copy'
  button.textContent = 'Copy'
  button.addEventListener('click', async () => {
    await navigator.clipboard.writeText(text.trim())
    button.textContent = 'Copied'
    setTimeout(() => { button.textContent = 'Copy' }, 1500)
  })
  block.append(button)
}
const links = [...document.querySelectorAll('.docs aside a')]
if (links.length) {
  const seen = new IntersectionObserver((entries) => {
    for (const entry of entries) if (entry.isIntersecting) for (const link of links) link.classList.toggle('on', link.hash === `#${entry.target.id}`)
  }, { rootMargin: '-60px 0px -70% 0px' })
  document.querySelectorAll('.docs h2[id]').forEach((heading) => seen.observe(heading))
}
const film = document.querySelector('video')
if (film && matchMedia('(prefers-reduced-motion: reduce)').matches) { film.removeAttribute('autoplay'); film.pause() }
