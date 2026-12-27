import { execFileSync } from 'node:child_process'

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

/**
 * @param {string} cmd
 * @param {string[]} args
 */
function defaultExec(cmd, args) {
  const isWin = process.platform === 'win32'
  execFileSync(isWin ? `${cmd}.cmd` : cmd, args, {
    stdio: 'inherit',
    shell: isWin,
  })
}

/**
 * Runs lint, typecheck, and related unit tests for staged JS/TS files.
 * @param {{ stagedFiles: readonly string[]; exec?: (cmd: string, args: string[]) => void }} opts
 */
export function runPreCommitChecks({ stagedFiles, exec = defaultExec }) {
  const jsTsFiles = filterJsTsFiles(stagedFiles)
  if (jsTsFiles.length === 0) return

  exec('npm', ['run', 'lint', '--silent'])
  exec('npx', ['tsc', '--noEmit'])
  exec('npx', ['vitest', 'related', '--run', '--passWithNoTests', ...jsTsFiles])
}

if (
  import.meta.url === `file://${process.argv[1]}` ||
  process.argv[1]?.endsWith('pre-commit-checks.mjs')
) {
  runPreCommitChecks({ stagedFiles: getStagedFiles() })
}
