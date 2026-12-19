'use client'

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { routes } from '@/src/core/lib/routes'
import { useDictionary } from '@/src/core/i18n'
import { useClient, gql } from 'urql'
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

interface SearchEntry extends OverlayItem {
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

function searchHref(q: string) {
    return `${routes.events.search}?tab=archivo&q=${encodeURIComponent(q)}`
}

function toEntries(prefix: string, items: OverlayItem[]): SearchEntry[] {
    return items.map((item) => ({ ...item, key: `${prefix}:${item.id}` }))
}

/**
 * Search state shared by the desktop dropdown and the mobile full-screen
 * view: debounced server lookups, one-time suggestions and recent searches.
 */
function useSearchModel(active: boolean) {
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

type SearchModel = ReturnType<typeof useSearchModel>

function SearchIcon({ className = 'w-4 h-4' }: { className?: string }) {
    return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
        </svg>
    )
}

interface PanelProps {
    model: SearchModel
    listboxId: string
    activeIndex: number
    onPick: (entry: SearchEntry) => void
    label: string
}

/** The listbox: grouped options, empty and loading states. Options are links. */
function SearchPanel({ model, listboxId, activeIndex, onPick, label }: PanelProps) {
    const dict = useDictionary().layout.search
    const { groups, seeAll, searching, loading, results, term, flat } = model
    const indexOf = (key: string) => flat.findIndex((e) => e.key === key)
    const idle = !searching
    const chips = [
        { label: dict.chipListing, href: `${routes.events.search}?tab=cartelera&source=future` },
        { label: dict.chipNearby, href: `${routes.events.search}?tab=archivo&filtro=cerca` },
        { label: dict.chipFestivals, href: `${routes.events.search}?tab=archivo&filtro=festivales` },
        { label: dict.chipRock, href: searchHref('Rock') },
        { label: dict.chipElectronic, href: searchHref('Electrónica') },
    ]
    const showEmpty = searching && !loading && results !== null && groups.length === 0

    return (
        <div>
            {idle && (
                <p className="px-4 pt-4 pb-1 font-body text-[14px] text-ritual-gray-light-3">{dict.hint}</p>
            )}
            <ul id={listboxId} role="listbox" aria-label={label} className="m-0 p-0 list-none">
                {groups.map((group) => (
                    <li key={group.id} role="presentation" className="border-t border-dashed border-ritual-border-subtle first:border-t-0">
                        <ul role="group" aria-labelledby={`${listboxId}-${group.id}`} className="m-0 p-0 list-none">
                            <li role="presentation" id={`${listboxId}-${group.id}`} className="px-4 pt-3 pb-1 font-label text-ritual-micro tracking-[0.12em] text-ritual-gray-text">
                                {group.label}
                            </li>
                            {group.entries.map((entry) => {
                                const index = indexOf(entry.key)
                                return (
                                    <Option key={entry.key} entry={entry} id={`${listboxId}-opt-${index}`} active={index === activeIndex} onPick={onPick} />
                                )
                            })}
                        </ul>
                    </li>
                ))}
                {seeAll && (
                    <li role="presentation" className="border-t border-dashed border-ritual-border-subtle">
                        <ul role="group" aria-label={dict.open} className="m-0 p-0 list-none">
                            <Option entry={seeAll} id={`${listboxId}-opt-${indexOf(seeAll.key)}`} active={indexOf(seeAll.key) === activeIndex} onPick={onPick} subtle />
                        </ul>
                    </li>
                )}
            </ul>
            {idle && (
                <div className="px-4 pt-3 pb-4">
                    <p className="font-label text-ritual-micro tracking-[0.12em] text-ritual-gray-text pb-2">{dict.shortcuts}</p>
                    <ul className="m-0 p-0 list-none flex flex-wrap gap-2">
                        {chips.map((chip) => (
                            <li key={chip.href}>
                                <Link
                                    href={chip.href}
                                    onClick={() => onPick({ key: 'chip', id: chip.href, label: chip.label, meta: null, href: chip.href })}
                                    className="inline-flex items-center min-h-[44px] md:min-h-[32px] px-4 md:px-3 border border-ritual-border-subtle font-figure text-[16px] md:text-[14px] tracking-[0.06em] uppercase text-ritual-bone hover:border-ritual-red"
                                >
                                    {chip.label}
                                </Link>
                            </li>
                        ))}
                    </ul>
                    {groups.length === 0 && (
                        <p className="pt-4 font-body text-[13px] text-ritual-gray-text">{dict.emptyFallback}</p>
                    )}
                </div>
            )}
            <p role="status" aria-live="polite" className="px-4 py-3 font-body text-[13px] text-ritual-gray-text empty:hidden">
                {loading ? dict.loading : showEmpty ? dict.noResults.replace('{query}', term) : ''}
            </p>
        </div>
    )
}

function Option({ entry, id, active, onPick, subtle }: { entry: SearchEntry; id: string; active: boolean; onPick: (e: SearchEntry) => void; subtle?: boolean }) {
    return (
        <li
            id={id}
            role="option"
            aria-selected={active}
            className={`relative border-l-2 ${active ? 'border-ritual-red bg-ritual-surface-high' : 'border-transparent'}`}
        >
            <Link
                href={entry.href}
                tabIndex={-1}
                onClick={() => onPick(entry)}
                className="flex items-baseline justify-between gap-3 px-4 py-2.5 min-h-[44px] md:min-h-[40px] hover:bg-ritual-surface"
            >
                {subtle ? (
                    <span className="font-body text-[14px] text-ritual-gray-light-3 truncate">{entry.label}</span>
                ) : (
                    <span className="font-display text-[19px] leading-tight uppercase tracking-[0.02em] text-ritual-bone truncate">{entry.label}</span>
                )}
                {entry.meta && <span className="font-body text-[12px] text-ritual-gray-text shrink-0 max-w-[45%] truncate">{entry.meta}</span>}
            </Link>
        </li>
    )
}

/** Shared keyboard handling for the combobox input. */
function useComboKeys(model: SearchModel, onCommit: (href: string) => void, onEscape: () => void) {
    const [activeIndex, setActiveIndex] = useState(-1)
    const { flat, term } = model
    // eslint-disable-next-line react-hooks/set-state-in-effect -- keyboard highlight restarts whenever the option list changes
    useEffect(() => setActiveIndex(-1), [flat])

    function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
        if (e.key === 'ArrowDown') {
            e.preventDefault()
            setActiveIndex((i) => (flat.length === 0 ? -1 : (i + 1) % flat.length))
        } else if (e.key === 'ArrowUp') {
            e.preventDefault()
            setActiveIndex((i) => (flat.length === 0 ? -1 : i <= 0 ? flat.length - 1 : i - 1))
        } else if (e.key === 'Enter') {
            e.preventDefault()
            const entry = flat[activeIndex]
            if (entry) {
                if (entry.key.startsWith('recent:') || entry.key === 'see-all') model.remember(entry.key === 'see-all' ? term : entry.label)
                onCommit(entry.href)
            } else if (term) {
                model.remember(term)
                onCommit(searchHref(term))
            }
        } else if (e.key === 'Escape') {
            e.preventDefault()
            onEscape()
        }
    }
    return { activeIndex, onKeyDown }
}

function useIsDesktop() {
    return useCallback(() => (typeof window.matchMedia === 'function' ? window.matchMedia('(min-width: 768px)').matches : true), [])
}

export function GlobalSearch() {
    const dict = useDictionary().layout.search
    const router = useRouter()
    const client = useClient()
    const isDesktop = useIsDesktop()
    const [desktopOpen, setDesktopOpen] = useState(false)
    const [mobileOpen, setMobileOpen] = useState(false)
    const desktopInputRef = useRef<HTMLInputElement>(null)
    const mobileInputRef = useRef<HTMLInputElement>(null)
    const triggerRef = useRef<HTMLButtonElement>(null)
    const desktopRef = useRef<HTMLDivElement>(null)
    const mobileViewRef = useRef<HTMLDivElement>(null)
    const desktopListId = useId()
    const mobileListId = useId()

    const model = useSearchModel(desktopOpen || mobileOpen)
    const { setQuery } = model

    const closeAll = useCallback(() => {
        setDesktopOpen(false)
        setMobileOpen(false)
        setQuery('')
    }, [setQuery])

    const go = useCallback(
        (href: string) => {
            closeAll()
            router.push(href)
        },
        [closeAll, router]
    )

    const desktopKeys = useComboKeys(model, go, () => {
        setDesktopOpen(false)
    })
    const mobileKeys = useComboKeys(model, go, () => {
        closeAll()
        triggerRef.current?.focus()
    })

    // Global shortcuts: "/" and Ctrl/Cmd+K focus the header input on desktop
    // and open the full-screen view on mobile.
    useEffect(() => {
        function focusSearch() {
            if (isDesktop()) {
                desktopInputRef.current?.focus()
                setDesktopOpen(true)
            } else {
                setMobileOpen(true)
            }
        }
        function onKeyDown(e: KeyboardEvent) {
            const target = e.target as HTMLElement | null
            const isTyping =
                target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA' || target?.tagName === 'SELECT' || target?.isContentEditable
            if ((e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey)) {
                e.preventDefault()
                focusSearch()
            } else if (e.key === '/' && !isTyping && !e.metaKey && !e.ctrlKey && !e.altKey) {
                e.preventDefault()
                focusSearch()
            }
        }
        window.addEventListener('keydown', onKeyDown)
        return () => window.removeEventListener('keydown', onKeyDown)
    }, [isDesktop])

    // Desktop: click outside closes the dropdown.
    useEffect(() => {
        if (!desktopOpen) return
        function onPointerDown(e: MouseEvent) {
            if (desktopRef.current && !desktopRef.current.contains(e.target as Node)) setDesktopOpen(false)
        }
        document.addEventListener('mousedown', onPointerDown)
        return () => document.removeEventListener('mousedown', onPointerDown)
    }, [desktopOpen])

    // Mobile: focus the input on open, keep Tab inside the view, lock page scroll.
    useEffect(() => {
        if (!mobileOpen) return
        mobileInputRef.current?.focus()
        const previous = document.body.style.overflow
        document.body.style.overflow = 'hidden'
        function trap(e: KeyboardEvent) {
            if (e.key !== 'Tab' || !mobileViewRef.current) return
            const focusables = mobileViewRef.current.querySelectorAll<HTMLElement>('button, input, a[href]:not([tabindex="-1"])')
            if (focusables.length === 0) return
            const first = focusables[0]
            const last = focusables[focusables.length - 1]
            if (e.shiftKey && document.activeElement === first) {
                e.preventDefault()
                last.focus()
            } else if (!e.shiftKey && document.activeElement === last) {
                e.preventDefault()
                first.focus()
            }
        }
        document.addEventListener('keydown', trap)
        return () => {
            document.body.style.overflow = previous
            document.removeEventListener('keydown', trap)
        }
    }, [mobileOpen])

    const desktopExpanded = desktopOpen
    const desktopActiveId = desktopKeys.activeIndex >= 0 ? `${desktopListId}-opt-${desktopKeys.activeIndex}` : undefined
    const mobileActiveId = mobileKeys.activeIndex >= 0 ? `${mobileListId}-opt-${mobileKeys.activeIndex}` : undefined

    return (
        <>
            {/* Desktop: a real input that opens an anchored dropdown right under it. */}
            <div ref={desktopRef} className="relative hidden md:block">
                <div
                    className={`flex items-center gap-2 border bg-ritual-surface px-3 min-h-[36px] motion-safe:transition-[width] motion-safe:duration-200 ${
                        desktopExpanded ? 'w-[26rem] border-ritual-red' : 'w-56 lg:w-72 border-ritual-border-subtle'
                    }`}
                >
                    <SearchIcon className="w-4 h-4 text-ritual-gray-text shrink-0" />
                    <input
                        ref={desktopInputRef}
                        type="text"
                        role="combobox"
                        aria-expanded={desktopExpanded}
                        aria-controls={desktopListId}
                        aria-autocomplete="list"
                        aria-activedescendant={desktopActiveId}
                        aria-label={dict.inputLabel}
                        autoComplete="off"
                        enterKeyHint="search"
                        placeholder={dict.placeholder}
                        title={dict.openHint}
                        value={model.query}
                        onFocus={() => setDesktopOpen(true)}
                        onChange={(e) => {
                            model.setQuery(e.target.value)
                            setDesktopOpen(true)
                        }}
                        onKeyDown={desktopKeys.onKeyDown}
                        className="flex-1 min-w-0 bg-transparent font-body text-[14px] text-ritual-bone placeholder:text-ritual-gray-text ritual-search-input min-h-[34px]"
                    />
                    <kbd aria-hidden="true" className={`font-label text-ritual-micro text-ritual-gray-text border border-ritual-border-subtle px-1 ${desktopExpanded ? 'hidden' : ''}`}>/</kbd>
                </div>
                {desktopExpanded && (
                    <div className="absolute right-0 top-full mt-1 w-[26rem] max-w-[90vw] max-h-[70vh] overflow-y-auto bg-ritual-panel border border-ritual-border-subtle shadow-xl">
                        <SearchPanel model={model} listboxId={desktopListId} activeIndex={desktopKeys.activeIndex} onPick={(e) => { model.remember(e.key.startsWith('recent:') ? e.label : model.term); closeAll() }} label={dict.inputLabel} />
                    </div>
                )}
            </div>

            {/* Mobile: an icon that opens a full-screen, solid search view. */}
            <button
                ref={triggerRef}
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label={dict.open}
                aria-haspopup="dialog"
                aria-expanded={mobileOpen}
                className="md:hidden inline-flex items-center justify-center min-h-[44px] min-w-[44px] text-ritual-bone hover:bg-ritual-surface transition-colors"
            >
                <SearchIcon className="w-5 h-5" />
            </button>

            {mobileOpen && createPortal(
                // Portal: the header's backdrop-blur would otherwise become the
                // containing block of this fixed view and clip it to the header.
                <div
                    ref={mobileViewRef}
                    role="dialog"
                    aria-modal="true"
                    aria-label={dict.dialogLabel}
                    className="md:hidden fixed inset-0 z-[70] flex flex-col bg-ritual-bg motion-safe:animate-[ritual-search-in_220ms_ease-out]"
                >
                    <div className="flex items-center gap-1 border-b-2 border-ritual-border-subtle focus-within:border-ritual-red pt-[env(safe-area-inset-top)] pr-2">
                        <button
                            type="button"
                            onClick={() => {
                                closeAll()
                                triggerRef.current?.focus()
                            }}
                            aria-label={dict.back}
                            className="inline-flex items-center justify-center min-h-[48px] min-w-[48px] text-ritual-bone"
                        >
                            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <path d="m15 18-6-6 6-6" />
                            </svg>
                        </button>
                        <input
                            ref={mobileInputRef}
                            type="text"
                            role="combobox"
                            aria-expanded
                            aria-controls={mobileListId}
                            aria-autocomplete="list"
                            aria-activedescendant={mobileActiveId}
                            aria-label={dict.inputLabel}
                            autoComplete="off"
                            enterKeyHint="search"
                            placeholder={dict.placeholder}
                            value={model.query}
                            onChange={(e) => model.setQuery(e.target.value)}
                            onKeyDown={mobileKeys.onKeyDown}
                            className="flex-1 min-w-0 bg-transparent font-body text-[18px] text-ritual-bone placeholder:text-ritual-gray-text ritual-search-input min-h-[48px]"
                        />
                        {model.query && (
                            <button
                                type="button"
                                onClick={() => {
                                    model.setQuery('')
                                    mobileInputRef.current?.focus()
                                }}
                                aria-label={dict.clear}
                                className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] text-ritual-gray-text"
                            >
                                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                    <path d="M18 6 6 18" />
                                    <path d="m6 6 12 12" />
                                </svg>
                            </button>
                        )}
                    </div>
                    <div className="flex-1 overflow-y-auto pb-[env(safe-area-inset-bottom)]">
                        <SearchPanel model={model} listboxId={mobileListId} activeIndex={mobileKeys.activeIndex} onPick={(e) => { model.remember(e.key.startsWith('recent:') ? e.label : model.term); closeAll() }} label={dict.inputLabel} />
                    </div>
                </div>,
                document.body
            )}
        </>
    )
}
