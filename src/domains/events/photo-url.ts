/**
 * Hosts whose images may be stored as a full URL in event_photos.storage_path
 * instead of a path in our bucket. Only freely licensed sample photos live
 * there, so the list stays narrow: any other absolute URL is treated as a
 * bucket path and never rendered from a third-party host.
 */
const EXTERNAL_PHOTO_HOSTS = new Set(['upload.wikimedia.org', 'thumb.wikimedia.org'])

export function isExternalPhotoUrl(storagePath: string): boolean {
  try {
    const url = new URL(storagePath)
    return url.protocol === 'https:' && EXTERNAL_PHOTO_HOSTS.has(url.hostname)
  } catch {
    return false
  }
}

/** Public URL for a stored photo: allowlisted absolute URLs pass through, bucket paths go through `publicUrlOf`. */
export function resolvePhotoUrl(storagePath: string, publicUrlOf: (path: string) => string): string {
  return isExternalPhotoUrl(storagePath) ? storagePath : publicUrlOf(storagePath)
}
