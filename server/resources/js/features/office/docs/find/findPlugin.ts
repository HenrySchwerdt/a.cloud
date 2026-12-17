import { Plugin, PluginKey } from 'prosemirror-state'
import { Decoration, DecorationSet } from 'prosemirror-view'
import styles from '../docs.module.css'
import { findMatches, type Match } from './search'

export type FindState = { query: string; matchCase: boolean; wholeWord: boolean; matches: readonly Match[]; current: number }

export const EMPTY_FIND: FindState = { query: '', matchCase: false, wholeWord: false, matches: [], current: 0 }

export const findKey = new PluginKey<FindState>('find')

export type FindMeta = { query: string; matchCase: boolean; wholeWord?: boolean; current?: number }

export const findPlugin = new Plugin<FindState>({
  key: findKey,
  state: {
    init: () => EMPTY_FIND,
    apply: (tr, value) => {
      const meta: FindMeta | undefined = tr.getMeta(findKey)
      if (!meta && !(tr.docChanged && value.query.length > 0)) return value
      const query = meta?.query ?? value.query
      const matchCase = meta?.matchCase ?? value.matchCase
      const wholeWord = meta?.wholeWord ?? value.wholeWord
      const matches = findMatches(tr.doc, query, matchCase, wholeWord)
      const wanted = meta?.current ?? value.current
      return { query, matchCase, wholeWord, matches, current: matches.length === 0 ? 0 : Math.min(Math.max(wanted, 0), matches.length - 1) }
    },
  },
  props: {
    decorations: (state) => {
      const find = findKey.getState(state)
      if (!find || find.matches.length === 0) return null
      return DecorationSet.create(
        state.doc,
        find.matches.map((match, index) => Decoration.inline(match.from, match.to, { class: index === find.current ? styles.findCurrent : styles.findHit })),
      )
    },
  },
})
