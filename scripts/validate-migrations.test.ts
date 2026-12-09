import { describe, it, expect } from 'vitest'
import { validateMigrations } from './validate-migrations.mjs'

describe('validateMigrations', () => {
  it('accepts valid, unique, ordered migrations', () => {
    const errors = validateMigrations({
      files: ['20260216230434_remote_schema.sql', '20260919000001_notifications.sql'],
    })
    expect(errors).toEqual([])
  })

  it('rejects malformed migration filenames', () => {
    const errors = validateMigrations({
      files: ['20260919_bad_name.sql', '20260919000001_UpperCase.sql'],
    })
    expect(errors).toHaveLength(2)
    expect(errors[0]).toContain('20260919_bad_name.sql')
    expect(errors[1]).toContain('20260919000001_UpperCase.sql')
  })

  it('rejects duplicate 14-digit version prefixes and names both files', () => {
    const errors = validateMigrations({
      files: ['20260919000000_notifications.sql', '20260919000000_expenses_client_id.sql'],
    })
    expect(errors).toHaveLength(1)
    expect(errors[0]).toContain('20260919000000')
    expect(errors[0]).toContain('20260919000000_notifications.sql')
    expect(errors[0]).toContain('20260919000000_expenses_client_id.sql')
  })

  it('rejects a new migration older than the latest migration on main', () => {
    const errors = validateMigrations({
      files: [
        '20260919000001_existing.sql',
        '20260918000000_in_the_past.sql',
      ],
      baseFiles: ['20260919000001_existing.sql'],
    })
    expect(errors).toHaveLength(1)
    expect(errors[0]).toContain('20260918000000_in_the_past.sql')
    expect(errors[0]).toContain('20260919000001')
  })
})
