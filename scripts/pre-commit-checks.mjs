import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'

const JS_TS_FILE_RE = /\.(ts|tsx|js|jsx|mjs)$/

/**
 * Filters staged file paths down to JS/TS source files.
 * @param {readonly string[]} files
 * @returns {string[]}
 */
export function filterJsTsFiles(files) {
  return files.filter((file) => JS_TS_FILE_RE.test(file))
}

/**
 * Returns non-deleted staged file paths using NUL-delimited git output so
 * spaces and Next.js bracketed routes (`[id]`) are preserved literally.
 * @returns {string[]}
 */
export function getStagedFiles() {
  const out = execFileSync(
    'git',
    ['diff', '--cached', '--name-only', '-z', '--diff-filter=ACMR'],
    { encoding: 'utf8' }
  )
  return out.split('\0').filter(Boolean)
}

// Local tool entry points, run with the current Node binary. No shell is
// involved, so staged paths with spaces or brackets reach each tool intact
// on every platform.
const BIN_PATHS = {
  eslint: 'node_modules/eslint/bin/eslint.js',
  tsc: 'node_modules/typescript/bin/tsc',
  vitest: 'node_modules/vitest/vitest.mjs',
}

/**
 * Runs a Node script with the current Node binary and no shell.
 * @param {string} script
 * @param {string[]} args
 * @param {import('node:child_process').ExecFileSyncOptions} [options]
 */
export function runNodeBin(script, args, options = { stdio: 'inherit' }) {
  return execFileSync(process.execPath, [script, ...args], options)
}

/**
 * @param {keyof typeof BIN_PATHS} bin
 * @param {string[]} args
 */
function defaultExec(bin, args) {
  runNodeBin(resolve(BIN_PATHS[bin]), args)
}

/**
 * Runs lint, typecheck, and related unit tests for staged JS/TS files.
 * @param {{ stagedFiles: readonly string[]; exec?: (bin: keyof typeof BIN_PATHS, args: string[]) => void }} opts
 */
export function runPreCommitChecks({ stagedFiles, exec = defaultExec }) {
  const jsTsFiles = filterJsTsFiles(stagedFiles)
  if (jsTsFiles.length === 0) return

  exec('eslint', [])
  exec('tsc', ['--noEmit'])
  exec('vitest', ['related', '--run', '--passWithNoTests', ...jsTsFiles])
}

if (
  import.meta.url === `file://${process.argv[1]}` ||
  process.argv[1]?.endsWith('pre-commit-checks.mjs')
) {
  runPreCommitChecks({ stagedFiles: getStagedFiles() })
}
