const one = selector => document.querySelector(selector)
const all = selector => [...document.querySelectorAll(selector)]
const names = ['Ideas for tomorrow', 'Problem', 'Our solution', 'Market', 'Business model', 'Funding']
const finder = one('#finder')
const query = finder.querySelector('input')
const rail = one('.rail')
const cinema = one('#cinema')
const film = cinema.querySelector('video')
let current = 0

function button(label, run) {
  const element = document.createElement('button')
  element.type = 'button'
  element.textContent = label
  element.addEventListener('click', run)
  return element
}

function selectSlide(index) {
  current = (index + names.length) % names.length
  one('#slide').src = `media/slide-${current + 1}.webp`
  one('#slide').alt = names[current]
  one('#position').textContent = `Slide ${current + 1} of ${names.length}`
  all('.rail button').forEach((item, i) => item.setAttribute('aria-pressed', String(current === i)))
}

names.forEach((name, i) => {
  const thumb = button(String(i + 1), () => selectSlide(i))
  const image = new Image()
  image.src = `media/slide-${i + 1}.webp`
  image.alt = name
  thumb.append(image)
  rail.append(thumb)
})
selectSlide(0)
all('[data-move]').forEach(control => control.addEventListener('click', () => selectSlide(current + Number(control.dataset.move))))

function search() {
  const results = one('#results')
  results.replaceChildren()
  names.forEach((title, i) => {
    const label = `${i + 1}   ${title}`
    if (label.toLowerCase().includes(query.value.toLowerCase().trim())) {
      results.append(button(label, () => {
        selectSlide(i)
        finder.close()
        one('#tour').scrollIntoView({ block: 'center' })
        one("[data-open]").focus({ preventScroll: true })
      }))
    }
  })
  if (!results.childElementCount) results.textContent = 'No matching slides'
}

function openSearch() {
  query.value = ''
  search()
  finder.showModal()
  query.focus()
}
one('[data-open]').addEventListener('click', openSearch)
one('kbd').textContent = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ K' : 'Ctrl K'
query.addEventListener('input', search)
query.addEventListener('keydown', event => {
  if (event.key === 'Enter') { event.preventDefault(); one("#results button")?.click() }
  if (event.key === 'ArrowDown') one('#results button')?.focus()
})
document.addEventListener('keydown', event => {
  if (cinema.open || finder.open || event.target.matches('input, textarea')) return
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault()
    openSearch()
  }
  if (rail.contains(event.target) && ['ArrowDown', 'ArrowUp'].includes(event.key)) {
    event.preventDefault()
    selectSlide(current + (event.key === 'ArrowDown' ? 1 : -1))
    rail.children[current].focus()
  }
})

function panel(name) {
  all('.panel').forEach(item => { item.hidden = item.id !== name })
  all('[data-panel]').forEach(tab => tab.setAttribute('aria-pressed', String(tab.dataset.panel === name)))
}
all('[data-panel]').forEach(tab => tab.addEventListener('click', () => panel(tab.dataset.panel)))

function request(action) {
  panel('ai')
  const reply = one('.response')
  if (action === 'figures') {
    selectSlide(3)
    reply.textContent = 'Slide 4 shows 48 participants, 92% satisfaction and 3× growth.'
    return
  }
  if (one('#review')) {
    reply.textContent = 'The review is already on your sample calendar.'
    return
  }
  reply.textContent = 'Add a 30-minute review at 14:00 today?'
  reply.append(button('Run action', () => {
    const event = document.createElement('p')
    event.id = 'review'
    event.textContent = '14:00 · Deck review'
    one('#agenda p:last-child').before(event)
    reply.textContent = 'Added to Today in this demo.'
    panel('today')
  }), button('Cancel', () => { reply.textContent = 'Cancelled' }))
}
all('[data-ask]').forEach(item => item.addEventListener('click', () => request(item.dataset.ask)))
all('[data-demo]').forEach(item => item.addEventListener('click', event => {
  event.preventDefault()
  if (item.dataset.demo === 'review') request('review')
  else panel('notes')
  one('.companion').scrollIntoView({ block: 'center' })
  one('[data-panel][aria-pressed=true]').focus({ preventScroll: true })
}))
one('[data-play]').addEventListener('click', () => {
  cinema.showModal()
  film.play().catch(() => film.focus())
})
if (location.hash === '#film') {
  cinema.showModal()
  history.replaceState(null, '', location.pathname + location.search)
}
cinema.addEventListener('close', () => film.pause())
for (const modal of [finder, cinema]) {
  modal.addEventListener('click', event => {
    if (event.target === modal && !modal.matches(':hover')) modal.close()
  })
}
