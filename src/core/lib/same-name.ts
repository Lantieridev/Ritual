function normalize(name: string): string {
    return name
        .normalize('NFD')
        .replace(/\p{Diacritic}/gu, '')
        .toLowerCase()
        .replace(/[^\p{Letter}\p{Number}]/gu, '')
}

/**
 * Whether a catalogue result is the artist that was asked for. Searches return
 * their best guess, and a poster is better than another band's face.
 */
export function isSameName(requested: string, found: string): boolean {
    const wanted = normalize(requested)
    return wanted !== '' && wanted === normalize(found)
}
