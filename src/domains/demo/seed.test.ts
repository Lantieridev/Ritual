import { describe, it, expect, vi } from 'vitest'
import { isDemoPhotoSrc } from '@/src/domains/demo/photos'
import { buildDemoSeedPlan, demoUuid, seedDemoUser } from '@/src/domains/demo/seed'

const NOW = new Date('2026-12-07T15:00:00Z')
const USER = '11111111-1111-4111-8111-111111111111'
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

describe('demoUuid', () => {
  it('is deterministic, v5-shaped and different per fixture id', () => {
    expect(demoUuid('demo-event-1')).toBe(demoUuid('demo-event-1'))
    expect(demoUuid('demo-event-1')).toMatch(UUID)
    expect(demoUuid('demo-event-1')).not.toBe(demoUuid('demo-event-2'))
  })
})

describe('buildDemoSeedPlan', () => {
  const plan = buildDemoSeedPlan(USER, NOW)

  it('seeds every artist with a sample photo the collection grid recognises', () => {
    for (const a of plan.artists) {
      expect(
        isDemoPhotoSrc(a.image_url as string) ||
          String(a.image_url).startsWith('/demo/') ||
          String(a.image_url).startsWith('https://'),
      ).toBe(true)
    }
  })

  it('is seeded from the guest-mode fixtures (single source of truth)', () => {
    expect(plan.events.length).toBeGreaterThanOrEqual(40)
    expect(plan.attendance.length).toBeGreaterThanOrEqual(34)
    expect(plan.artists.length).toBeGreaterThanOrEqual(17)
    expect(plan.festivals.length).toBeGreaterThanOrEqual(5)
  })

  it('flags every catalog row as demo, so they can be hidden and wiped', () => {
    for (const rows of [plan.venues, plan.artists, plan.events, plan.festivals]) {
      expect(rows.every((r) => r.is_demo === true)).toBe(true)
    }
  })

  it('only references rows it creates', () => {
    const ids = (rows: Array<Record<string, unknown>>) => new Set(rows.map((r) => r.id))
    const events = ids(plan.events)
    const artists = ids(plan.artists)
    const venues = ids(plan.venues)
    const festivals = ids(plan.festivals)
    expect(plan.lineups.every((l) => events.has(l.event_id) && artists.has(l.artist_id))).toBe(true)
    expect(plan.events.every((e) => e.venue_id === null || venues.has(e.venue_id))).toBe(true)
    expect(plan.festivalEvents.every((f) => festivals.has(f.festival_id) && events.has(f.event_id))).toBe(true)
    expect(plan.attendance.every((a) => events.has(a.event_id))).toBe(true)
    expect(plan.expenses.every((x) => x.event_id === null || events.has(x.event_id))).toBe(true)
    expect(plan.wishlist.every((w) => artists.has(w.artist_id))).toBe(true)
  })

  it('writes the user-owned rows for that user only', () => {
    for (const rows of [plan.attendance, plan.expenses, plan.festivalAttendance, plan.wishlist]) {
      expect(rows.every((r) => r.user_id === USER)).toBe(true)
    }
  })

  it('keeps sample content fake', () => {
    expect(plan.attendance.filter((a) => a.review).every((a) => /muestra/.test(String(a.review)))).toBe(true)
  })
})

function fakeAdmin({ existing, isDemo = true, pages }: { existing: boolean; isDemo?: boolean; pages?: Array<Array<{ id: string; email: string; app_metadata?: Record<string, unknown> }>> }) {
  const calls: string[] = []
  const query = (table: string) => ({
    delete: () => ({
      eq: (col: string, val: unknown) => { calls.push(`delete ${table} ${col}=${typeof val === 'boolean' ? val : 'user'}`); return Promise.resolve({ error: null }) },
      in: (col: string, vals: unknown[]) => { calls.push(`delete ${table} ${col} in ${vals.length} demo`); return Promise.resolve({ error: null }) },
    }),
    select: () => ({ eq: (col: string, val: unknown) => { calls.push(`select ${table} ${col}=${val}`); return Promise.resolve({ data: [{ id: 'e1' }, { id: 'e2' }], error: null }) } }),
    insert: (rows: unknown[]) => { calls.push(`insert ${table} ${rows.length}`); return Promise.resolve({ error: null }) },
    update: () => ({ eq: () => { calls.push(`update ${table}`); return Promise.resolve({ error: null }) } }),
  })
  const admin = {
    from: query,
    auth: {
      admin: {
        createUser: vi.fn(async () =>
          existing
            ? { data: { user: null }, error: { message: 'User already registered' } }
            : { data: { user: { id: USER } }, error: null }),
        listUsers: vi.fn(async ({ page }: { page: number }) => ({
          data: { users: (pages ?? [[{ id: USER, email: 'demo@example.test', app_metadata: isDemo ? { is_demo: true } : {} }]])[page - 1] ?? [] },
          error: null,
        })),
        updateUserById: vi.fn(async () => ({ error: null })),
        mfa: {
          listFactors: vi.fn(async () => ({ data: { factors: [{ id: 'planted-factor' }] }, error: null })),
          deleteFactor: vi.fn(async () => ({ data: {}, error: null })),
        },
      },
    },
  }
  return { admin, calls }
}

describe('seedDemoUser', () => {
  const creds = { email: 'demo@example.test', password: 'pw-for-test' }

  it('removes any second factor planted on the existing demo account', async () => {
    const { admin } = fakeAdmin({ existing: true })
    await seedDemoUser(admin as never, creds, NOW)
    expect(admin.auth.admin.mfa.deleteFactor).toHaveBeenCalledWith({ id: 'planted-factor', userId: USER })
  })

  it('wipes only the demo user rows and demo-flagged catalog rows, then re-creates them', async () => {
    const { admin, calls } = fakeAdmin({ existing: false })
    const result = await seedDemoUser(admin as never, creds, NOW)

    const deletes = calls.filter((c) => c.startsWith('delete'))
    expect(deletes.every((c) => c.endsWith('user_id=user') || c.endsWith('is_demo=true') || c.endsWith(' demo'))).toBe(true)
    expect(calls.indexOf('delete events is_demo=true')).toBeLessThan(calls.findIndex((c) => c.startsWith('insert events')))
    expect(calls.findIndex((c) => c.startsWith('insert venues'))).toBeLessThan(calls.findIndex((c) => c.startsWith('insert events')))
    expect(calls.findIndex((c) => c.startsWith('insert events'))).toBeLessThan(calls.findIndex((c) => c.startsWith('insert attendance')))
    expect(calls).toContain('delete google_calendar_events user_id=user')
    expect(calls).toContain('delete google_calendar_links user_id=user')
    expect(result.userId).toBe(USER)
    expect(calls).toContain('delete lineups event_id in 2 demo')
    expect(calls.indexOf('delete lineups event_id in 2 demo')).toBeLessThan(calls.indexOf('delete events is_demo=true'))
    expect(admin.auth.admin.createUser).toHaveBeenCalledWith(expect.objectContaining({ app_metadata: { is_demo: true } }))
  })

  it('is idempotent: re-running restores the credentials of the existing user', async () => {
    const { admin } = fakeAdmin({ existing: true })
    await seedDemoUser(admin as never, creds, NOW)

    expect(admin.auth.admin.updateUserById).toHaveBeenCalledWith(USER, expect.objectContaining({ email: creds.email, password: creds.password }))
  })

  it('refuses to touch an existing account that is not the demo account', async () => {
    const { admin, calls } = fakeAdmin({ existing: true, isDemo: false })
    await expect(seedDemoUser(admin as never, creds, NOW)).rejects.toThrow(/not the demo account/)
    expect(admin.auth.admin.updateUserById).not.toHaveBeenCalled()
    expect(calls).toEqual([])
  })

  it('finds the demo user on a later page of the user list', async () => {
    const filler = Array.from({ length: 1000 }, (_, i) => ({ id: `x${i}`, email: `u${i}@example.test` }))
    const { admin } = fakeAdmin({ existing: true, pages: [filler, [{ id: USER, email: 'DEMO@example.test', app_metadata: { is_demo: true } }]] })
    const result = await seedDemoUser(admin as never, creds, NOW)
    expect(result.userId).toBe(USER)
    expect(admin.auth.admin.listUsers).toHaveBeenCalledTimes(2)
  })

  it('stops with a clear error when a step fails', async () => {
    const { admin } = fakeAdmin({ existing: false })
    admin.from = (() => ({
      delete: () => ({ eq: () => Promise.resolve({ error: { message: 'boom' } }) }),
    })) as never
    await expect(seedDemoUser(admin as never, creds, NOW)).rejects.toThrow(/demo seed: wipe expenses: boom/)
  })
})
