/**
 * Copies the service worker Next prerendered into `public/serwist/`, so Vercel serves it
 * as a static file instead of invoking the /serwist/[path] function (which cannot load
 * @serwist/turbopack there: it needs next/dist/server/config.js and more that the
 * function bundle does not contain, see app/serwist/[path]/route.ts).
 *
 * Runs as `postbuild`, only on Vercel: elsewhere `next dev` / `next start` keep serving
 * the route, and a stale copy in public/ would shadow it.
 */
import { copyFileSync, existsSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

if (!process.env.VERCEL) {
  console.log('publish-service-worker: not on Vercel, skipping')
  process.exit(0)
}

const root = fileURLToPath(new URL('../', import.meta.url))
const from = `${root}.next/server/app/serwist/`
const to = `${root}public/serwist/`
mkdirSync(to, { recursive: true })

for (const [source, target] of [['sw.js.body', 'sw.js'], ['sw.js.map.body', 'sw.js.map']]) {
  if (!existsSync(from + source)) {
    console.error(`publish-service-worker: ${from + source} is missing`)
    process.exit(1)
  }
  copyFileSync(from + source, to + target)
}
console.log('publish-service-worker: copied sw.js and sw.js.map into public/serwist/')
