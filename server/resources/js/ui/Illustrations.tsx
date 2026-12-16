import type { ReactNode } from 'react'

export type IllustrationName = 'folder' | 'search' | 'trash' | 'star' | 'shared' | 'recent' | 'error' | 'users' | 'lock'

const SOFT = 'var(--c-primary-container)'
const LINE = 'var(--c-primary)'
const PAPER = 'var(--c-surface)'
const MUTED = 'var(--c-outline-variant)'

function Frame({ children }: { children: ReactNode }) {
  return (
    <svg width="200" height="150" viewBox="0 0 200 150" fill="none" aria-hidden="true" focusable="false">
      <ellipse cx="100" cy="132" rx="62" ry="7" fill="var(--c-surface-high)" />
      {children}
    </svg>
  )
}

const art: Record<IllustrationName, ReactNode> = {
  folder: (
    <>
      <path d="M40 48a8 8 0 0 1 8-8h34l10 12h60a8 8 0 0 1 8 8v58a8 8 0 0 1-8 8H48a8 8 0 0 1-8-8Z" fill={SOFT} />
      <rect x="54" y="38" width="76" height="62" rx="5" fill={PAPER} stroke={MUTED} strokeWidth="2" transform="rotate(-6 92 70)" />
      <path d="M40 66a8 8 0 0 1 8-8h104a8 8 0 0 1 8 8v52a8 8 0 0 1-8 8H48a8 8 0 0 1-8-8Z" fill={LINE} opacity="0.9" />
      <path d="M100 82v24m-12-12h24" stroke={PAPER} strokeWidth="5" strokeLinecap="round" />
    </>
  ),
  search: (
    <>
      <rect x="44" y="30" width="86" height="88" rx="8" fill={PAPER} stroke={MUTED} strokeWidth="2" />
      <path d="M58 52h42M58 66h58M58 80h30" stroke={MUTED} strokeWidth="5" strokeLinecap="round" />
      <circle cx="122" cy="92" r="24" fill={SOFT} stroke={LINE} strokeWidth="6" />
      <path d="m140 110 20 20" stroke={LINE} strokeWidth="8" strokeLinecap="round" />
    </>
  ),
  trash: (
    <>
      <path d="M62 56h76l-6 64a8 8 0 0 1-8 7H76a8 8 0 0 1-8-7Z" fill={SOFT} stroke={LINE} strokeWidth="4" strokeLinejoin="round" />
      <path d="M54 56h92" stroke={LINE} strokeWidth="6" strokeLinecap="round" />
      <path d="M84 56v-8a6 6 0 0 1 6-6h20a6 6 0 0 1 6 6v8" stroke={LINE} strokeWidth="4" />
      <path d="M86 74v34m14-34v34m14-34v34" stroke={PAPER} strokeWidth="5" strokeLinecap="round" />
    </>
  ),
  star: (
    <>
      <path d="m100 28 17 36 39 5-29 27 8 39-35-20-35 20 8-39-29-27 39-5Z" fill={SOFT} stroke={LINE} strokeWidth="4" strokeLinejoin="round" />
      <circle cx="152" cy="40" r="5" fill={LINE} opacity="0.5" />
      <circle cx="46" cy="96" r="4" fill={LINE} opacity="0.35" />
    </>
  ),
  shared: (
    <>
      <circle cx="72" cy="58" r="18" fill={SOFT} stroke={LINE} strokeWidth="4" />
      <circle cx="132" cy="58" r="18" fill={PAPER} stroke={MUTED} strokeWidth="4" />
      <path d="M38 118a34 34 0 0 1 68 0Z" fill={SOFT} stroke={LINE} strokeWidth="4" strokeLinejoin="round" />
      <path d="M112 118a28 28 0 0 1 56 0Z" fill={PAPER} stroke={MUTED} strokeWidth="4" strokeLinejoin="round" />
    </>
  ),
  recent: (
    <>
      <circle cx="100" cy="72" r="44" fill={SOFT} stroke={LINE} strokeWidth="5" />
      <path d="M100 44v30l20 14" stroke={LINE} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="100" cy="72" r="3" fill={LINE} />
    </>
  ),
  error: (
    <>
      <path d="M100 30 168 118H32Z" fill="var(--c-error-container)" stroke="var(--c-error)" strokeWidth="5" strokeLinejoin="round" />
      <path d="M100 66v28" stroke="var(--c-error)" strokeWidth="7" strokeLinecap="round" />
      <circle cx="100" cy="106" r="4.5" fill="var(--c-error)" />
    </>
  ),
  users: (
    <>
      <circle cx="100" cy="52" r="20" fill={SOFT} stroke={LINE} strokeWidth="4" />
      <path d="M58 122a42 42 0 0 1 84 0Z" fill={SOFT} stroke={LINE} strokeWidth="4" strokeLinejoin="round" />
      <path d="M150 50v22m-11-11h22" stroke={LINE} strokeWidth="5" strokeLinecap="round" />
    </>
  ),
  lock: (
    <>
      <rect x="58" y="62" width="84" height="62" rx="10" fill={SOFT} stroke={LINE} strokeWidth="4" />
      <path d="M76 62V50a24 24 0 0 1 48 0v12" stroke={LINE} strokeWidth="6" strokeLinecap="round" />
      <circle cx="100" cy="90" r="6" fill={LINE} />
      <path d="M100 94v12" stroke={LINE} strokeWidth="5" strokeLinecap="round" />
    </>
  ),
}

export function Illustration({ name }: { name: IllustrationName }) {
  return <Frame>{art[name]}</Frame>
}
