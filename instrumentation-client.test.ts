import { beforeEach, describe, expect, it, vi } from 'vitest'

const initMock = vi.fn()
const captureRouterTransitionStartMock = vi.fn()

vi.mock('@sentry/nextjs', () => ({
  init: initMock,
  captureRouterTransitionStart: captureRouterTransitionStartMock,
}))

describe('instrumentation-client', () => {
  beforeEach(() => {
    vi.resetModules()
    initMock.mockClear()
    vi.unstubAllEnvs()
  })

  it('initializes Sentry with 0.1 tracesSampleRate in production', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', 'https://example@sentry.io/1')

    const mod = await import('./instrumentation-client')

    expect(initMock).toHaveBeenCalledWith(
      expect.objectContaining({
        dsn: 'https://example@sentry.io/1',
        tracesSampleRate: 0.1,
        debug: false,
      })
    )
    expect(mod.onRouterTransitionStart).toBe(captureRouterTransitionStartMock)
  })

  it('initializes Sentry with 1.0 tracesSampleRate outside production', async () => {
    vi.stubEnv('NODE_ENV', 'development')

    await import('./instrumentation-client')

    expect(initMock).toHaveBeenCalledWith(
      expect.objectContaining({
        tracesSampleRate: 1.0,
      })
    )
  })

  it('does not send user info, cookies or bodies to Sentry', async () => {
    await import('./instrumentation-client')

    expect(initMock).toHaveBeenCalledWith(
      expect.objectContaining({
        dataCollection: expect.objectContaining({
          userInfo: false,
          cookies: false,
          httpBodies: [],
          databaseQueryData: false,
        }),
      })
    )
  })
})
