import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useClient, gql } from 'urql'
import { routes } from '@/src/core/lib/routes'
import { useDictionary } from '@/src/core/i18n'
import type {
    OverlayItem,
    OverlayResults,
    OverlaySuggestions,
} from '@/src/domains/search/actions'

const SearchSuggestionsQuery = gql`
  query SearchSuggestions {
    searchSuggestions {
      artists { id label meta href }
      upcoming { id label meta href }
    }
  }
`

const SearchOverlayQuery = gql`
  query SearchOverlay($query: String!) {
    searchOverlay(query: $query) {
      shows { id label meta href }
      artists { id label meta href }
      venues { id label meta href }
    }
  }
`

const RECENTS_KEY = 'ritual.recentSearches'
const MAX_RECENTS = 5
const DEBOUNCE_MS = 250
const MIN_CHARS = 2

export interface SearchEntry extends OverlayItem {
    key: string
}

interface SearchGroup {
    id: string
    label: string
    entries: SearchEntry[]
}

function readRecents(): string[] {
    try {
        const raw = window.localStorage.getItem(RECENTS_KEY)
        const parsed: unknown = raw ? JSON.parse(raw) : []
        return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string').slice(0, MAX_RECENTS) : []
    } catch {
        return []
    }
}

function writeRecents(list: string[]) {
    try {
        window.localStorage.setItem(RECENTS_KEY, JSON.stringify(list))
    } catch {
        /* storage unavailable: recents simply do not persist */
    }
}

export function searchHref(q: string) {
    return `${routes.events.search}?tab=archivo&q=${encodeURIComponent(q)}`
}

function toEntries(prefix: string, items: OverlayItem[]): SearchEntry[] {
    return items.map((item) => ({ ...item, key: `${prefix}:${item.id}` }))
}

/**
 * Search state shared by the desktop dropdown and the mobile full-screen
 * view: debounced server lookups, one-time suggestions and recent searches.
 */
export function useSearchModel(active: boolean) {
    const dict = useDictionary().layout.search
    const client = useClient()
    const [query, setQuery] = useState('')
    const [results, setResults] = useState<OverlayResults | null>(null)
    const [loading, setLoading] = useState(false)
    const [suggestions, setSuggestions] = useState<OverlaySuggestions | null>(null)
    const [recents, setRecents] = useState<string[]>([])
    const requestId = useRef(0)
    const suggestionsRequested = useRef(false)

    const term = query.trim()
    const searching = term.length >= MIN_CHARS

    useEffect(() => {
        if (!active) return
        // eslint-disable-next-line react-hooks/set-state-in-effect -- recents live in localStorage, readable only after mount
        setRecents(readRecents())
        if (suggestionsRequested.current) return
        suggestionsRequested.current = true
        client
            .query<{ searchSuggestions: OverlaySuggestions }>(SearchSuggestionsQuery, {})
            .toPromise()
            .then((res) => setSuggestions(res.data?.searchSuggestions ?? { artists: [], upcoming: [] }))
            .catch(() => setSuggestions({ artists: [], upcoming: [] }))
    }, [active, client])

    useEffect(() => {
        const id = ++requestId.current
        if (!active || !searching) {
            // eslint-disable-next-line react-hooks/set-state-in-effect -- clears stale results when the query becomes too short
            setResults(null)
            setLoading(false)
            return
        }
        setLoading(true)
        const timer = window.setTimeout(() => {
            client
                .query<{ searchOverlay: OverlayResults }>(SearchOverlayQuery, { query: term })
                .toPromise()
                .then((res) => {
                    if (id === requestId.current) {
                        setResults(res.data?.searchOverlay ?? { shows: [], artists: [], venues: [] })
                    }
                })
                .catch(() => {
                    if (id === requestId.current) setResults({ shows: [], artists: [], venues: [] })
                })
                .finally(() => {
                    if (id === requestId.current) setLoading(false)
                })
        }, DEBOUNCE_MS)
        return () => window.clearTimeout(timer)
    }, [active, searching, term, client])

    const groups = useMemo<SearchGroup[]>(() => {
        if (searching) {
            if (!results) return []
            return [
                { id: 'shows', label: dict.shows, entries: toEntries('show', results.shows) },
                { id: 'artists', label: dict.artists, entries: toEntries('artist', results.artists) },
                { id: 'venues', label: dict.venues, entries: toEntries('venue', results.venues) },
            ].filter((g) => g.entries.length > 0)
        }
        const out: SearchGroup[] = []
        if (recents.length > 0) {
            out.push({
                id: 'recent',
                label: dict.recent,
                entries: recents.map((r) => ({ key: `recent:${r}`, id: r, label: r, meta: null, href: searchHref(r) })),
            })
        }
        if (suggestions && suggestions.artists.length > 0) {
            out.push({ id: 'artists', label: dict.suggestedArtists, entries: toEntries('sa', suggestions.artists) })
        }
        if (suggestions && suggestions.upcoming.length > 0) {
            out.push({ id: 'upcoming', label: dict.upcoming, entries: toEntries('up', suggestions.upcoming) })
        }
        return out
    }, [searching, results, recents, suggestions, dict])

    const seeAll = useMemo<SearchEntry | null>(
        () =>
            searching
                ? { key: 'see-all', id: 'see-all', label: dict.seeAll.replace('{query}', term), meta: null, href: searchHref(term) }
                : null,
        [searching, term, dict]
    )

    const flat = useMemo(() => [...groups.flatMap((g) => g.entries), ...(seeAll ? [seeAll] : [])], [groups, seeAll])

    const remember = useCallback((value: string) => {
        const v = value.trim()
        if (!v) return
        const next = [v, ...readRecents().filter((r) => r.toLowerCase() !== v.toLowerCase())].slice(0, MAX_RECENTS)
        writeRecents(next)
        setRecents(next)
    }, [])

    return { query, setQuery, term, searching, loading, results, groups, seeAll, flat, remember }
}

export type SearchModel = ReturnType<typeof useSearchModel>
