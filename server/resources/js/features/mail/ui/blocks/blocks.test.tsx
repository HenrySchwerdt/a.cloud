import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import type { MailBlock, MailSpan } from '@/types/api'
import { SURFACE } from './contrast'
import { BlockList } from './BlockList'
import type { BlockEnv } from './env'

const MESSAGE = { mailboxId: 1, uid: 2 }
const LIGHT: BlockEnv = { theme: 'light', background: SURFACE.light, remote: false, message: MESSAGE }
const DARK: BlockEnv = { theme: 'dark', background: SURFACE.dark, remote: false, message: MESSAGE }

function span(text: string, extra: Partial<MailSpan> = {}): MailSpan {
  return { text, bold: false, italic: false, underline: false, strike: false, code: false, link: null, color: null, background: null, size: null, ...extra }
}

function block(extra: Partial<MailBlock>): MailBlock {
  return { kind: 'paragraph', level: 0, marker: null, quote: 0, align: 'left', spans: [], image: null, table: null, ...extra }
}

const BANNER = block({ kind: 'image', image: { local: null, remote: 'https://cdn.example/banner.png?a=1&b=2', alt: 'Banner', width: 600, height: null, link: null } })

test('a picture on the web shows its description until the reader allows it', () => {
  const held = renderToStaticMarkup(<BlockList blocks={[BANNER]} env={LIGHT} />)
  expect(held).not.toContain('<img')
  expect(held).toContain('Banner')
  const allowed = renderToStaticMarkup(<BlockList blocks={[BANNER]} env={{ ...LIGHT, remote: true }} />)
  expect(allowed).toContain('/mail/messages/1/2/remote?src=')
  expect(allowed).not.toContain('src="https://cdn.example')
  expect(allowed).toContain('referrerPolicy="no-referrer"')
})

test('links open in a new tab without giving the sender the opener or the referrer', () => {
  const html = renderToStaticMarkup(<BlockList blocks={[block({ spans: [span('read on', { link: 'https://ok.example/read' })] })]} env={LIGHT} />)
  expect(html).toContain('target="_blank"')
  expect(html).toContain('rel="noopener noreferrer nofollow"')
})

test('a dark sender colour stays on the light page and is replaced on the dark page', () => {
  const text = block({ spans: [span('Quiet text', { color: '#222222' })] })
  expect(renderToStaticMarkup(<BlockList blocks={[text]} env={LIGHT} />)).toContain('color:#222222')
  expect(renderToStaticMarkup(<BlockList blocks={[text]} env={DARK} />)).not.toContain('color:#222222')
})

test('a white cell loses its background on the dark page so its text stays readable', () => {
  const cell = { blocks: [block({ spans: [span('Offer', { color: '#111111' })] })], header: false, colspan: 1, rowspan: 1, background: '#ffffff', width: null, padding: null }
  const table = block({ kind: 'table', table: { rows: [[cell]], layout: true, border: false, width: null, background: null } })
  const dark = renderToStaticMarkup(<BlockList blocks={[table]} env={DARK} />)
  expect(dark).not.toContain('background-color:#ffffff')
  expect(dark).not.toContain('color:#111111')
  expect(renderToStaticMarkup(<BlockList blocks={[table]} env={LIGHT} />)).toContain('background-color:#ffffff')
})
