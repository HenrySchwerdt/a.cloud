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
    try { await navigator.clipboard.writeText(text.trim()) } catch {
      const range = document.createRange()
      range.selectNodeContents(block.querySelector("code") ?? block)
      const selection = getSelection()
      selection.removeAllRanges()
      selection.addRange(range)
      button.textContent = "Select and copy"
      return
    }
    button.textContent = 'Copied'
    setTimeout(() => { button.textContent = 'Copy' }, 1500)
  })
  block.append(button)
}
const lookup = document.querySelector('#lookup')
if (lookup) {
  const chapters = document.querySelector('#chapters')
  const contents = document.querySelector('#contents')
  const links = [...chapters.querySelectorAll('a')]
  const dialog = document.querySelector('#doc-search')
  const query = document.querySelector('#doc-query')
  const matches = document.querySelector('#matches')
  const sections = links.map(link => {
    const heading = document.getElementById(link.hash.slice(1))
    let body = ''
    for (let item = heading.nextElementSibling; item && item.tagName !== 'H2'; item = item.nextElementSibling) {
      body += ' ' + item.textContent
    }
    return { link, heading, body: body.toLowerCase() }
  })
  function expand(value) {
    contents.setAttribute('aria-expanded', String(value))
    chapters.classList.toggle('expanded', value)
  }
  contents.addEventListener('click', () => expand(!chapters.classList.contains('expanded')))
  chapters.addEventListener('click', () => expand(false))
  function results() {
    const term = query.value.toLowerCase().trim()
    matches.replaceChildren()
    const hits = sections.filter(({ link, body }) => link.textContent.toLowerCase().includes(term) || body.includes(term))
    for (const { link } of hits) {
      const result = document.createElement('a')
      result.href = link.hash
      result.textContent = link.textContent
      result.addEventListener('click', () => { expand(false); dialog.close() })
      matches.append(result)
    }
    if (!hits.length) matches.textContent = 'No results. Try a shorter search.'
  }
  function searchDocs() {
    query.value = ''
    results()
    dialog.showModal()
    query.focus()
  }
  lookup.querySelector('kbd').textContent = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ K' : 'Ctrl K'
  lookup.addEventListener('click', searchDocs)
  query.addEventListener('input', results)
  query.addEventListener('keydown', event => {
    if (event.key === 'Enter') {
      event.preventDefault()
      matches.querySelector('a')?.click()
    }
    if (event.key === 'ArrowDown') matches.querySelector('a')?.focus()
  })
  document.addEventListener('keydown', event => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault()
      if (!dialog.open) searchDocs()
    }
  })
  function mark() {
    const active = sections.findLast(section => section.heading.getBoundingClientRect().top <= 130) ?? sections[0]
    for (const { link } of sections) {
      if (active.link === link) link.setAttribute('aria-current', 'location')
      else link.removeAttribute('aria-current')
    }
  }
  addEventListener('scroll', mark, { passive: true })
  mark()
}
