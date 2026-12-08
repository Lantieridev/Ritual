import fs from 'node:fs'
import path from 'node:path'
import type { NextRequest } from 'next/server'

/**
 * Service worker route. `@serwist/turbopack` bundles the worker and the precache
 * manifest while Next prerenders this route at build time, which is all this app
 * needs. But the library also runs `loadNextConfig()` the moment its module loads, and
 * that is a `webpackIgnore` dynamic import of `next/dist/server/config.js` (plus webpack
 * hooks, next.config.ts and TypeScript), none of which the file tracer puts in the
 * serverless bundle. Vercel still invokes the function for this route (revalidation
 * of the prerender shows up as `X-Vercel-Cache: STALE`), so those invocations failed
 * with ERR_MODULE_NOT_FOUND.
 *
 * So the library is loaded lazily, only when the files do not exist yet (the build
 * itself and `next dev`). In production the route serves the bodies Next wrote for the
 * prerender (`.next/server/app/serwist/<file>.body`) and never loads the library.
 */
export const dynamic = 'force-static'
export const dynamicParams = false
export const revalidate = false

const PRERENDER_DIR = path.join(/* turbopackIgnore: true */ process.cwd(), '.next', 'server', 'app', 'serwist')
const CONTENT_TYPES: Record<string, string> = {
  '.js': 'application/javascript',
  '.map': 'application/json; charset=UTF-8',
}

type SerwistRoute = ReturnType<typeof import('@serwist/turbopack').createSerwistRoute>
let library: Promise<SerwistRoute> | undefined

function loadLibrary() {
  library ??= import('@serwist/turbopack').then(({ createSerwistRoute }) => {
    // Revision versions the precached offline fallback so a new deploy replaces it.
    // `||` (not `??`): outside a git checkout the env var is simply unset.
    const revision = process.env.VERCEL_GIT_COMMIT_SHA || crypto.randomUUID()
    return createSerwistRoute({
      additionalPrecacheEntries: [{ url: '/~offline', revision }],
      swSrc: 'app/sw.ts',
      // Only the desktop 3D ticket iframe uses these (~2 MB): not worth precaching on every phone.
      globIgnores: ['public/tickets/textures/**'],
      useNativeEsbuild: true,
    })
  })
  return library
}

function prerenderedBody(name: string) {
  if (process.env.NODE_ENV !== 'production') return null
  const file = path.join(PRERENDER_DIR, `${name}.body`)
  // Plain file names only (dynamicParams = false already limits `name`).
  return path.dirname(file) === PRERENDER_DIR && fs.existsSync(/* turbopackIgnore: true */ file) ? file : null
}

function respond(body: BodyInit | null, name: string) {
  return new Response(body, {
    headers: {
      'Content-Type': CONTENT_TYPES[path.extname(name)] || 'text/plain',
      'Service-Worker-Allowed': '/',
    },
  })
}

export async function generateStaticParams() {
  return (await loadLibrary()).generateStaticParams()
}

export async function GET(request: NextRequest, context: { params: Promise<{ path: string }> }) {
  const { path: name } = await context.params
  const file = prerenderedBody(name)
  if (file) return respond(fs.readFileSync(/* turbopackIgnore: true */ file), name)

  return (await loadLibrary()).GET(request, context)
}
