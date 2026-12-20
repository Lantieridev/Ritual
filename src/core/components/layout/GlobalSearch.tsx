'use client'

import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useRouter } from 'next/navigation'
import { useDictionary } from '@/src/core/i18n'
import { SearchIcon, SearchPanel } from './global-search/SearchPanel'
import { useComboKeys, useIsDesktop } from './global-search/useComboKeys'
import { useSearchModel } from './global-search/useSearchModel'

export function GlobalSearch() {
    const dict = useDictionary().layout.search
    const router = useRouter()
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
