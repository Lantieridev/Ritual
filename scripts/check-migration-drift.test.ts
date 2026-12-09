import { describe, it, expect, vi } from 'vitest'
import { compareMigrations, versionsFromFiles, fetchRemoteVersions, main } from './check-migration-drift.mjs'

describe('compareMigrations', () => {
  it('reports no drift when both sides match', () => {
    expect(compareMigrations({ localVersions: ['1', '2'], remoteVersions: ['2', '1'] })).toEqual({
      missingInProduction: [],
      unknownLocally: [],
    })
  })
  it('reports local versions missing in production and remote-only ones', () => {
    expect(compareMigrations({ localVersions: ['1', '3'], remoteVersions: ['1', '2'] })).toEqual({
      missingInProduction: ['3'],
      unknownLocally: ['2'],
    })
  })
})

describe('versionsFromFiles', () => {
  it('extracts 14-digit versions and ignores other files', () => {
    expect(versionsFromFiles(['20261222000000_a.sql', 'README.md'])).toEqual(['20261222000000'])
  })
})

describe('fetchRemoteVersions', () => {
  it('runs one read-only select and returns versions', async () => {
    const fetchImpl = vi.fn().mockResolvedValue({ ok: true, json: async () => [{ version: '1' }] })
    expect(await fetchRemoteVersions({ token: 't', projectRef: 'p', fetchImpl })).toEqual(['1'])
    const body = JSON.parse(fetchImpl.mock.calls[0][1].body)
    expect(body.query).toMatch(/^select /)
  })
  it('throws on an API error', async () => {
    const fetchImpl = vi.fn().mockResolvedValue({ ok: false, status: 401 })
    await expect(fetchRemoteVersions({ token: 't', projectRef: 'p', fetchImpl })).rejects.toThrow('401')
  })
})

describe('main', () => {
  it('skips gracefully without the secrets', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {})
    expect(await main({} as NodeJS.ProcessEnv)).toBe(0)
    expect(log.mock.calls[0][0]).toContain('SUPABASE_ACCESS_TOKEN')
    log.mockRestore()
  })
})
