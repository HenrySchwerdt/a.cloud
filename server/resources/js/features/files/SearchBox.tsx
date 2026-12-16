import { Suspense, useReducer, useRef } from 'react'
import { router, usePage } from '@inertiajs/react'
import List from '@mui/material/List'
import ListItem from '@mui/material/ListItem'
import { ListAction, SearchField } from '@/ui/kit'
import ListItemIcon from '@mui/material/ListItemIcon'
import ListItemText from '@mui/material/ListItemText'
import Paper from '@mui/material/Paper'
import Typography from '@mui/material/Typography'
import { usePeek, useResource } from '@/http/resource'
import { loaders, suggestCache } from '@/http/resources'
import { withQuery } from '@/http/url'
import { useT } from '@/i18n'
import { FileTypeIcon } from '@/ui/FileTypeIcon'
import { Skeleton } from '@/ui/Skeleton'
import { useDebounced } from '@/ui/hooks/useDebounced'
import { useHotkeys } from '@/ui/hooks/useHotkeys'
import { useOutsideClick } from '@/ui/hooks/useOutsideClick'
import { openEntry } from './openEntry'
import { initialSearch, searchReducer } from './searchState'
import styles from './search.module.css'

const MIN_QUERY = 2
const DEBOUNCE_MS = 180

function Results({ q, active }: { q: string; active: number }) {
  const t = useT()
  const results = useResource(suggestCache, q, loaders.suggest(q)).entries.slice(0, 8)
  if (results.length === 0) {
    return (
      <Typography variant="body1" color="text.secondary" sx={{ p: 2 }}>
        {t('search.none', { q })}
      </Typography>
    )
  }
  return (
    <List role="listbox" aria-label={t('search.suggestions')} disablePadding>
      {results.map((entry, index) => (
        <ListItem key={entry.id} id={`suggest-${entry.id}`} role="option" aria-selected={active === index} disablePadding>
          <ListAction selected={active === index} onClick={() => openEntry(entry)} tabIndex={-1} variant="compact">
            <ListItemIcon>
              <FileTypeIcon mime={entry.mime} name={entry.name} isDir={entry.isDir} />
            </ListItemIcon>
            <ListItemText primary={entry.name} secondary={entry.owner.displayName} slotProps={{ primary: { noWrap: true, variant: 'subtitle2' }, secondary: { noWrap: true } }} />
          </ListAction>
        </ListItem>
      ))}
    </List>
  )
}

export function SearchBox() {
  const t = useT()
  const { props } = usePage<{ query?: string }>()
  const inputRef = useRef<HTMLInputElement>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const [state, dispatch] = useReducer(searchReducer, initialSearch)
  const value = state.typed ?? props.query ?? ''
  const debounced = useDebounced(value.trim(), DEBOUNCE_MS)
  const known = usePeek(suggestCache, debounced)?.entries.slice(0, 8) ?? []
  const showResults = state.open && state.typed !== null && debounced.length >= MIN_QUERY

  useHotkeys((event) => {
    if (event.key !== '/') return
    event.preventDefault()
    inputRef.current?.focus()
  })
  useOutsideClick(rootRef, () => dispatch({ type: 'close' }), state.open)

  const submit = () => {
    const q = value.trim()
    const chosen = known[state.active]
    if (chosen) {
      dispatch({ type: 'close' })
      openEntry(chosen)
      return
    }
    if (q) {
      dispatch({ type: 'close' })
      router.visit(withQuery('/files/search', { q }))
    }
  }

  return (
    <div ref={rootRef} className={styles.root} data-open={showResults || undefined}>
      <SearchField
        inputRef={inputRef}
        label={t('search.label')}
        placeholder={t('search.placeholder')}
        clearLabel={t('search.clear')}
        value={value}
        squareBottom={showResults}
        onSubmit={submit}
        onFocus={() => dispatch({ type: 'open' })}
        onChange={(text) => dispatch({ type: 'type', value: text })}
        onClear={() => {
          dispatch({ type: 'type', value: '' })
          inputRef.current?.focus()
        }}
        onKeyDown={(event) => {
          if (showResults && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
            event.preventDefault()
            dispatch({ type: 'step', delta: event.key === 'ArrowDown' ? 1 : -1, count: known.length })
          } else if (event.key === 'Escape') dispatch({ type: 'close' })
        }}
        inputProps={{
          role: 'combobox',
          'aria-expanded': showResults,
          'aria-controls': showResults ? 'search-results' : undefined,
          'aria-activedescendant': showResults && known[state.active] ? `suggest-${known[state.active].id}` : undefined,
          'aria-autocomplete': 'list',
        }}
      />
      {showResults ? (
        <Paper id="search-results" elevation={2} className={styles.dropdown} sx={{ borderRadius: '0 0 8px 8px', backgroundColor: 'background.paper', border: '1px solid', borderTop: 0, borderColor: 'outlineVariant', overflow: 'hidden', py: 0.5 }}>
          <Suspense
            fallback={
              <div className={styles.loading}>
                <Skeleton height={40} />
                <Skeleton height={40} />
              </div>
            }
          >
            <Results q={debounced} active={state.active} />
          </Suspense>
        </Paper>
      ) : null}
    </div>
  )
}
