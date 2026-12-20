import { useCallback, useEffect, useState } from 'react'
import { searchHref, type SearchModel } from './useSearchModel'

/** Shared keyboard handling for the combobox input. */
export function useComboKeys(model: SearchModel, onCommit: (href: string) => void, onEscape: () => void) {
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

export function useIsDesktop() {
    return useCallback(() => (typeof window.matchMedia === 'function' ? window.matchMedia('(min-width: 768px)').matches : true), [])
}
