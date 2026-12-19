export type EventDateWindow = 'upcoming' | 'month' | 'past'

export interface DateWindowBounds {
    gte?: string
    lte?: string
    lt?: string
    ascending: boolean
}

export function parseDateWindow(value?: string): EventDateWindow {
    if (value === 'month' || value === 'past') return value
    return 'upcoming'
}

export function getDateWindowBounds(window: EventDateWindow, now = new Date()): DateWindowBounds {
    const isoNow = now.toISOString()
    if (window === 'past') {
        return { lt: isoNow, ascending: false }
    }
    if (window === 'month') {
        const endOfMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0, 23, 59, 59, 999))
        return { gte: isoNow, lte: endOfMonth.toISOString(), ascending: true }
    }
    return { gte: isoNow, ascending: true }
}

export interface CarteleraChipParams {
    artist?: string
    location?: string
    window?: EventDateWindow
}

export function carteleraChipHref(
    current: CarteleraChipParams,
    overrides: Partial<CarteleraChipParams>
): string {
    const artist = 'artist' in overrides ? overrides.artist : current.artist
    const location = 'location' in overrides ? overrides.location : current.location
    const window = 'window' in overrides ? overrides.window : current.window
    const source = window === 'past' ? 'past' : 'future'

    const usp = new URLSearchParams()
    if (artist?.trim()) usp.set('artist', artist.trim())
    if (location?.trim()) usp.set('location', location.trim())
    usp.set('source', source)
    if (window) usp.set('window', window)
    usp.set('tab', 'cartelera')
    return `/buscar?${usp.toString()}`
}
