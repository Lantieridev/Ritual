/**
 * Images from other hosts must not go through the service worker: re-fetched
 * from there they fall under the `connect-src` policy instead of `img-src`, and
 * the browser blocks them from the second visit on.
 */
export function isCrossOriginImage(request: Pick<Request, 'destination' | 'url'>, origin: string): boolean {
  return request.destination === 'image' && new URL(request.url).origin !== origin
}
