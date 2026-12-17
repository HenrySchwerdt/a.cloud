const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
const film = document.querySelector('[data-film]')
const play = document.querySelector('[data-play]')
play?.addEventListener('click', () => {
  play.hidden = true
  film.parentElement.classList.add('live')
  film.controls = true
  film.play()
  film.focus()
})
film?.addEventListener('ended', () => { film.controls = false; film.load(); play.hidden = false; film.parentElement.classList.remove('live') })
const screen = document.querySelector('[data-screen]')
if (screen && !calm) {
  const tilt = () => {
    const top = screen.parentElement.getBoundingClientRect().top
    const part = Math.min(1, Math.max(0, (top - innerHeight * 0.12) / (innerHeight * 0.75)))
    screen.style.setProperty('--tilt', `${(part * 24).toFixed(2)}deg`)
    screen.style.setProperty('--grow', (1 - part * 0.06).toFixed(4))
  }
  let waiting = false
  addEventListener('scroll', () => {
    if (waiting) return
    waiting = true
    requestAnimationFrame(() => { waiting = false; tilt() })
  }, { passive: true })
  tilt()
}
const steps = [...document.querySelectorAll('[data-step]')]
const views = new Map([...document.querySelectorAll('[data-view]')].map((video) => [video.dataset.view, video]))
function activate(name) {
  for (const step of steps) step.classList.toggle('on', step.dataset.step === name)
  for (const [key, video] of views) {
    const on = key === name
    if (on && !video.classList.contains('on')) { video.currentTime = 0; if (!calm) video.play().catch(() => {}) }
    if (!on) video.pause()
    video.classList.toggle('on', on)
  }
}
activate(steps[0]?.dataset.step)
const middle = new IntersectionObserver((entries) => { for (const entry of entries) if (entry.isIntersecting) activate(entry.target.dataset.step) }, { rootMargin: '-48% 0px -48% 0px' })
steps.forEach((step) => middle.observe(step))
const near = new IntersectionObserver((entries) => { for (const entry of entries) { if (entry.isIntersecting && !calm) entry.target.play().catch(() => {}); else entry.target.pause() } }, { threshold: 0.4 })
document.querySelectorAll('.step video').forEach((video) => near.observe(video))
