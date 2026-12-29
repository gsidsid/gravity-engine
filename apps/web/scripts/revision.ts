import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

// Distinguish a tagged archive from a Git checkout with unpublished edits.
// Emit only a short commit id and a flag. No branch, path or remote URL.
export function buildRevision(
  root = fileURLToPath(new URL('../../../', import.meta.url)),
  supplied = process.env.GRAVITY_SOURCE_REVISION,
) {
  const git = (...args: string[]) => execFileSync('git', ['--no-optional-locks', ...args], {
    cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 4000,
  }).trim()
  try {
    git('ls-files', '--error-unmatch', 'apps/web/sandbox.html')
    const hash = git('rev-parse', '--verify', 'HEAD').slice(0, 9)
    const changes = git('status', '--porcelain', '--untracked-files=normal', '--',
      'apps/web', 'apps/worker', 'crates', 'worlds', 'Cargo.lock', 'Cargo.toml')
    return hash + (changes ? ' + edits' : '')
  } catch {
    return supplied && /^[0-9a-f]{9,40}$/.test(supplied) ? supplied.slice(0, 9) : 'Unversioned'
  }
}
