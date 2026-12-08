/**
 * Artists worth listing under an event title. An artist already named in the
 * title ("Divididos + Ciro y los Persas") would only repeat it, so it is
 * dropped; if nothing is left the caller shows no subtitle at all.
 */
export function eventSubtitleArtists(
  eventName: string | null | undefined,
  artistNames: Array<string | null | undefined> | undefined,
): string[] {
  const title = (eventName ?? '').toLowerCase()
  const names = (artistNames ?? []).filter((n): n is string => Boolean(n))
  if (!title) return names
  return names.filter((n) => !title.includes(n.toLowerCase()))
}
