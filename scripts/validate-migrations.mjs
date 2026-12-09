import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'

const MIGRATION_NAME_RE = /^(\d{14})_([a-z0-9_]+)\.sql$/

/**
 * Historical files that predate the naming convention or have known exceptions.
 * Keep this list explicit and documented.
 */
export const HISTORICAL_EXCEPTIONS = new Set([
  // Empty initial remote schema placeholder
  '20260216230434_remote_schema.sql',
])

/**
 * @param {{ files: string[]; baseFiles?: string[] | null }} opts
 * @returns {string[]}
 */
export function validateMigrations({ files, baseFiles = null }) {
  const errors = []
  const byVersion = new Map()

  for (const file of files) {
    if (!file.endsWith('.sql')) {
      errors.push(`Invalid migration file extension (expected .sql): ${file}`)
      continue
    }

    const match = MIGRATION_NAME_RE.exec(file)
    if (!match && !HISTORICAL_EXCEPTIONS.has(file)) {
      errors.push(
        `Invalid migration filename "${file}": must match ^\\d{14}_[a-z0-9_]+\\.sql$`
      )
      continue
    }

    const version = match ? match[1] : file.slice(0, 14)
    const existing = byVersion.get(version)
    if (existing) {
      errors.push(
        `Duplicate migration version "${version}": ${existing} and ${file}`
      )
    } else {
      byVersion.set(version, file)
    }
  }

  if (baseFiles && baseFiles.length > 0) {
    const baseSet = new Set(baseFiles)
    const baseVersions = baseFiles
      .map((f) => f.slice(0, 14))
      .filter((v) => /^\d{14}$/.test(v))
      .sort()
    const latestBaseVersion = baseVersions.at(-1)

    if (latestBaseVersion) {
      for (const file of files) {
        if (baseSet.has(file)) continue
        const version = file.slice(0, 14)
        if (/^\d{14}$/.test(version) && version < latestBaseVersion) {
          errors.push(
            `Migration "${file}" (version ${version}) is older than the latest migration on main (${latestBaseVersion})`
          )
        }
      }
    }
  }

  return errors
}

function getBaseMigrations(baseRef) {
  try {
    const out = execFileSync(
      'git',
      ['ls-tree', '-r', '--name-only', baseRef, 'supabase/migrations'],
      { encoding: 'utf8' }
    )
    return out
      .split(/\r?\n/)
      .map((line) => path.basename(line.trim()))
      .filter(Boolean)
  } catch {
    return null
  }
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('validate-migrations.mjs')) {
  const migrationsDir = path.resolve(process.cwd(), 'supabase/migrations')
  const files = fs.existsSync(migrationsDir) ? fs.readdirSync(migrationsDir).sort() : []
  const baseRef = process.env.MIGRATIONS_BASE_REF || null
  const baseFiles = baseRef ? getBaseMigrations(baseRef) : null

  const errors = validateMigrations({ files, baseFiles })
  if (errors.length > 0) {
    console.error('Migration validation failed:')
    for (const err of errors) {
      console.error(`  - ${err}`)
    }
    process.exit(1)
  }
  console.log(`Validated ${files.length} migration(s) successfully.`)
}
