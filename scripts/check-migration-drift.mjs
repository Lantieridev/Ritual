import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const VERSION_RE = /^(\d{14})_[a-z0-9_]+\.sql$/

/**
 * Compares migration versions in the repo with the ones applied in production.
 * @param {{ localVersions: string[]; remoteVersions: string[] }} opts
 * @returns {{ missingInProduction: string[]; unknownLocally: string[] }}
 */
export function compareMigrations({ localVersions, remoteVersions }) {
  const remote = new Set(remoteVersions)
  const local = new Set(localVersions)
  return {
    missingInProduction: [...local].filter((v) => !remote.has(v)).sort(),
    unknownLocally: [...remote].filter((v) => !local.has(v)).sort(),
  }
}

/** @param {string[]} files */
export function versionsFromFiles(files) {
  return files.map((f) => VERSION_RE.exec(f)?.[1]).filter(Boolean)
}

/**
 * Read-only: runs a single SELECT through the Supabase Management API.
 * Nothing is ever applied from CI.
 */
export async function fetchRemoteVersions({ token, projectRef, fetchImpl = fetch }) {
  const res = await fetchImpl(`https://api.supabase.com/v1/projects/${projectRef}/database/query`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: 'select version from supabase_migrations.schema_migrations order by version' }),
  })
  if (!res.ok) throw new Error(`Supabase API answered ${res.status}`)
  const rows = await res.json()
  return rows.map((r) => String(r.version))
}

export async function main(env = process.env) {
  const token = env.SUPABASE_ACCESS_TOKEN
  const projectRef = env.SUPABASE_PROJECT_REF
  if (!token || !projectRef) {
    console.log(
      'Migration drift check skipped: SUPABASE_ACCESS_TOKEN and SUPABASE_PROJECT_REF are not set.\n' +
        'To enable it, the repo owner adds both as repository secrets (Settings > Secrets and variables > Actions).\n' +
        'The token is only used for a read-only SELECT; see docs/migrations.md.',
    )
    return 0
  }
  const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'supabase', 'migrations')
  const localVersions = versionsFromFiles(fs.readdirSync(dir))
  const remoteVersions = await fetchRemoteVersions({ token, projectRef })
  const { missingInProduction, unknownLocally } = compareMigrations({ localVersions, remoteVersions })
  if (unknownLocally.length) {
    console.warn(`::warning::Applied in production but absent from the repo: ${unknownLocally.join(', ')}`)
  }
  if (missingInProduction.length) {
    console.error(`::error::Migrations in the repo but NOT applied in production: ${missingInProduction.join(', ')}`)
    console.error('Apply them to production (migration first, then deploy the code that needs them).')
    return 1
  }
  console.log(`No drift: ${localVersions.length} local migrations are all applied in production.`)
  return 0
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().then(
    (code) => process.exit(code),
    (err) => {
      console.error(`Drift check could not run: ${err.message}`)
      process.exit(1)
    },
  )
}
