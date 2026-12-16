import type { ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { ThemeProvider } from '@mui/material/styles'
import { theme } from './theme'

const ICON_LIKE = [/^[a-z0-9]+(_[a-z0-9]+)+$/, /^[A-Z][A-Za-z0-9]*Icon$/, /^lucide(-[a-z0-9]+)+$/]

export function renderWithTheme(node: ReactElement): string {
  return renderToStaticMarkup(<ThemeProvider theme={theme}>{node}</ThemeProvider>)
}

export function drawnIcons(html: string): string[] {
  return [...html.matchAll(/<svg[^>]*>([\s\S]*?)<\/svg>/g)].map((match) => match[1])
}

export function emptyIcons(html: string): string[] {
  return drawnIcons(html).filter((body) => !/<(path|circle|rect|line|polyline|polygon|ellipse)\b/.test(body) || /<path(?![^>]*\sd="[^"]+")[^>]*>/.test(body))
}

export function visibleWords(html: string): string[] {
  return html.replace(/<style[^>]*>[^<]*<\/style>/g, ' ').replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean)
}

export function iconNamesShownAsText(html: string): string[] {
  return visibleWords(html).filter((word) => ICON_LIKE.some((pattern) => pattern.test(word)))
}
