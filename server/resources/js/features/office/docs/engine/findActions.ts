import type { EditorState, Transaction } from 'prosemirror-state'
import { replaceAllTr, selectMatchTr } from '../find/findOps'
import { EMPTY_FIND, findKey, type FindState } from '../find/findPlugin'
import { currentIndex } from '../find/search'

export type FindHost = { state: () => EditorState; dispatch: (tr: Transaction) => void }

export const findStateOf = (host: FindHost): FindState => findKey.getState(host.state()) ?? EMPTY_FIND

export function selectMatch(host: FindHost, index: number): void {
  const tr = selectMatchTr(host.state(), findStateOf(host), index)
  if (tr) host.dispatch(tr)
}

export function setFind(host: FindHost, query: string, matchCase: boolean, wholeWord: boolean): void {
  const from = host.state().selection.from
  host.dispatch(host.state().tr.setMeta(findKey, { query, matchCase, wholeWord, current: 0 }))
  const { matches } = findStateOf(host)
  if (matches.length > 0) selectMatch(host, currentIndex(matches, from))
}

export function clearFind(host: FindHost): void {
  host.dispatch(host.state().tr.setMeta(findKey, { query: '', matchCase: false, wholeWord: false, current: 0 }))
}

export function stepFind(host: FindHost, direction: 1 | -1): void {
  const { matches, current } = findStateOf(host)
  if (matches.length > 0) selectMatch(host, (current + direction + matches.length) % matches.length)
}

export function replaceCurrent(host: FindHost, replacement: string): void {
  const { matches, current } = findStateOf(host)
  const match = matches[current]
  if (!match) return
  host.dispatch(host.state().tr.insertText(replacement, match.from, match.to))
  selectMatch(host, Math.min(current, Math.max(0, findStateOf(host).matches.length - 1)))
}

export function replaceAll(host: FindHost, replacement: string): number {
  const { matches } = findStateOf(host)
  if (matches.length > 0) host.dispatch(replaceAllTr(host.state(), matches, replacement))
  return matches.length
}
