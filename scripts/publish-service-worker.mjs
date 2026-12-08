/**
 * Builds the service worker after `next build` and writes it to `public/serwist-static/`, so
 * Vercel serves it as a static file instead of invoking the /serwist/[path] function
 * (which cannot load @serwist/turbopack there: it needs next/dist/server/config.js and
 * more that the function bundle does not contain, see app/serwist/[path]/route.ts).
 *
 * Runs as `postbuild`, only on Vercel: elsewhere `next dev` / `next start` keep serving
 * the route, and a stale copy in public/ would shadow it. The options mirror the route's.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { createSerwistRoute } from '@serwist/turbopack'

if (!process.env.VERCEL) {
  console.log('publish-service-worker: not on Vercel, skipping')
  process.exit(0)
}

const route = createSerwistRoute({
  additionalPrecacheEntries: [{ url: '/~offline', revision: process.env.VERCEL_GIT_COMMIT_SHA || randomUUID() }],
  swSrc: 'app/sw.ts',
  // Only the desktop 3D ticket iframe uses these (~2 MB): not worth precaching on every phone.
  globIgnores: ['public/tickets/textures/**'],
  useNativeEsbuild: true,
})

const outDir = fileURLToPath(new URL('../public/serwist-static/', import.meta.url))
const files = []
for (const { path: name } of await route.generateStaticParams()) {
  const response = await route.GET(null, { params: Promise.resolve({ path: name }) })
  files.push([name, Buffer.from(await response.arrayBuffer())])
}
if (!files.some(([name]) => name === 'sw.js')) {
  console.error('publish-service-worker: the library did not produce sw.js')
  process.exit(1)
}

const worker = files.find(([name]) => name === 'sw.js')[1].toString()
if (worker.includes('tickets/textures')) {
  console.error('publish-service-worker: the precache manifest still lists tickets/textures')
  process.exit(1)
}

mkdirSync(outDir, { recursive: true })
for (const [name, content] of files) writeFileSync(outDir + name, content)
console.log(`publish-service-worker: wrote ${files.map(([name]) => name).join(', ')} to public/serwist-static/`)
