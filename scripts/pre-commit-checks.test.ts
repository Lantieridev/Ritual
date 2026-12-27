import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, it, expect, vi } from 'vitest'
import { filterJsTsFiles, runNodeBin, runPreCommitChecks } from './pre-commit-checks.mjs'

describe('pre-commit-checks', () => {
  it('filters only JS/TS source files while preserving bracketed Next.js route paths', () => {
    const files = filterJsTsFiles([
      'README.md',
      'app/events/[id]/page.tsx',
      'src/core/lib/validation.ts',
      'scripts/pre-commit-checks.mjs',
      'supabase/migrations/20270105000500_ticket_wallet.sql',
    ])

    expect(files).toEqual([
      'app/events/[id]/page.tsx',
      'src/core/lib/validation.ts',
      'scripts/pre-commit-checks.mjs',
    ])
  })

  it('skips lint, typecheck, and tests when no JS/TS files are staged', () => {
    const exec = vi.fn()
    runPreCommitChecks({ stagedFiles: ['README.md', 'docs/architecture.md'], exec })
    expect(exec).not.toHaveBeenCalled()
  })

  it('runs lint, tsc, and vitest related tests for staged JS/TS files (#440)', () => {
    const exec = vi.fn()
    runPreCommitChecks({
      stagedFiles: ['README.md', 'app/events/[id]/page.tsx', 'src/core/lib/validation.ts'],
      exec,
    })

    expect(exec).toHaveBeenNthCalledWith(1, 'eslint', [])
    expect(exec).toHaveBeenNthCalledWith(2, 'tsc', ['--noEmit'])
    expect(exec).toHaveBeenNthCalledWith(3, 'vitest', [
      'related',
      '--run',
      '--passWithNoTests',
      'app/events/[id]/page.tsx',
      'src/core/lib/validation.ts',
    ])
  })

  it('passes a staged path with spaces to the tool as one argument', () => {
    const dir = mkdtempSync(join(tmpdir(), 'pre-commit-'))
    const script = join(dir, 'argv.cjs')
    writeFileSync(script, 'console.log(JSON.stringify(process.argv.slice(2)))')

    const out = runNodeBin(script, ['app/my events/[id]/page.tsx'], { encoding: 'utf8' })

    expect(JSON.parse(String(out))).toEqual(['app/my events/[id]/page.tsx'])
  })
})
