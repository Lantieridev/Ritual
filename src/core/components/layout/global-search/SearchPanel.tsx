import Link from 'next/link'
import { routes } from '@/src/core/lib/routes'
import { useDictionary } from '@/src/core/i18n'
import { searchHref, type SearchEntry, type SearchModel } from './useSearchModel'

export function SearchIcon({ className = 'w-4 h-4' }: { className?: string }) {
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
export function SearchPanel({ model, listboxId, activeIndex, onPick, label }: PanelProps) {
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
