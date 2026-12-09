import { describe, it, expect, vi } from 'vitest'

vi.mock('@/src/core/lib/supabase/server', () => ({ createClient: vi.fn() }))
vi.mock('@/src/graphql/client', () => ({ getClient: vi.fn() }))
vi.mock('@/src/domains/auth/components', () => ({}))

describe('document titles (WCAG 2.4.2)', () => {
  it('gives login, signup and not-found their own title', async () => {
    const pages = await Promise.all([import('./login/page'), import('./signup/page'), import('./not-found')])

    expect(pages.map((page) => page.metadata?.title)).toEqual([
      'Ingresar — RITUAL',
      'Crear cuenta — RITUAL',
      'Página no encontrada — RITUAL',
    ])
  })
})
