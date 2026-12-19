import { builder } from './builder'
import {
    loadSearchSuggestions,
    searchOverlay,
    type OverlayItem,
    type OverlayResults,
    type OverlaySuggestions,
} from '@/src/domains/search/actions'

const OverlayItemRef = builder.objectRef<OverlayItem>('OverlayItem')
OverlayItemRef.implement({
    fields: (t) => ({
        id: t.exposeID('id'),
        label: t.exposeString('label'),
        meta: t.exposeString('meta', { nullable: true }),
        href: t.exposeString('href'),
    }),
})

const OverlaySuggestionsRef = builder.objectRef<OverlaySuggestions>('OverlaySuggestions')
OverlaySuggestionsRef.implement({
    fields: (t) => ({
        artists: t.field({ type: [OverlayItemRef], resolve: (r) => r.artists }),
        upcoming: t.field({ type: [OverlayItemRef], resolve: (r) => r.upcoming }),
    }),
})

const OverlayResultsRef = builder.objectRef<OverlayResults>('OverlayResults')
OverlayResultsRef.implement({
    fields: (t) => ({
        shows: t.field({ type: [OverlayItemRef], resolve: (r) => r.shows }),
        artists: t.field({ type: [OverlayItemRef], resolve: (r) => r.artists }),
        venues: t.field({ type: [OverlayItemRef], resolve: (r) => r.venues }),
    }),
})

builder.queryField('searchSuggestions', (t) =>
    t.field({
        type: OverlaySuggestionsRef,
        resolve: async () => loadSearchSuggestions(),
    })
)

builder.queryField('searchOverlay', (t) =>
    t.field({
        type: OverlayResultsRef,
        args: {
            query: t.arg.string({ required: true }),
        },
        resolve: async (_root, args) => searchOverlay(args.query),
    })
)
