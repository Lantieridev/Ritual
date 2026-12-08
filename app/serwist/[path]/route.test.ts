import { afterEach, describe, expect, it, vi } from 'vitest'

const createSerwistRoute = vi.fn(() => ({
  generateStaticParams: async () => [{ path: 'sw.js' }],
  GET: async () => new Response('built-by-library'),
}))
vi.mock('@serwist/turbopack', () => ({ createSerwistRoute }))

const files = new Map<string, Buffer>()
const slashes = (file: string) => file.split('\\').join('/')
vi.mock('node:fs', () => {
  const api = {
    existsSync: (file: string) => files.has(slashes(file)),
    readFileSync: (file: string) => files.get(slashes(file)),
  }
  return { default: api, ...api }
})

const params = (path: string) => ({ params: Promise.resolve({ path }) })
const prerendered = (name: string) => `${slashes(process.cwd())}/.next/server/app/serwist/${name}.body`

afterEach(() => {
  vi.unstubAllEnvs()
  vi.resetModules()
  files.clear()
  createSerwistRoute.mockClear()
})

describe('/serwist/[path] route', () => {
  it('serves the prerendered body in production without loading @serwist/turbopack', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    files.set(prerendered('sw.js'), Buffer.from('self.skipWaiting()'))
    const { GET } = await import('./route')

    const res = await GET(new Request('https://ritual.test/serwist/sw.js') as never, params('sw.js'))

    expect(res.status).toBe(200)
    expect(res.headers.get('Content-Type')).toBe('application/javascript')
    expect(res.headers.get('Service-Worker-Allowed')).toBe('/')
    expect(await res.text()).toBe('self.skipWaiting()')
    expect(createSerwistRoute).not.toHaveBeenCalled()
  })

  it('does not load the library when the module is imported (the lambda crash)', async () => {
    await import('./route')
    expect(createSerwistRoute).not.toHaveBeenCalled()
  })

  it('lets the library build the files when nothing is prerendered yet (build, dev)', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    const { GET, generateStaticParams } = await import('./route')

    expect(await generateStaticParams()).toEqual([{ path: 'sw.js' }])
    const res = await GET(new Request('https://ritual.test/serwist/sw.js') as never, params('sw.js'))

    expect(await res.text()).toBe('built-by-library')
  })

  it('keeps the 3D ticket textures out of the precache', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    const { generateStaticParams } = await import('./route')
    await generateStaticParams()

    expect(createSerwistRoute).toHaveBeenCalledWith(
      expect.objectContaining({ globIgnores: expect.arrayContaining(['public/tickets/textures/**']) })
    )
  })
})
