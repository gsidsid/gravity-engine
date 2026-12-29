import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { cadence } from '../src/sandbox/renderer/cadence.ts'
import { buildRevision } from '../scripts/revision.ts'

test('A 4.5 fps interval counts even when the simulation clamps dt and terrain arrives late', () => {
  const log = cadence()
  log.reset('Metal')
  assert.equal(log.snapshot(), undefined)
  log.resolution(2311, 1444, '1426x892')
  log.submit(0, 10)
  for (let i = 1; i <= 45; i++) {
    const end = 10 + i * 1000 / 4.5
    log.submit(end - 13, end, i <= 25 ? { covered: i > 3, lensReady: i > 11 } : undefined, i <= 13)
  }
  const v = log.snapshot()
  assert.equal(v.intervals, 45)
  assert.ok(Math.abs(v.rate - 4.5) < .0001)
  assert.equal(v.slow, 45)
  assert.equal(v.renderer, 'Metal')
  assert.equal(v.loop, 13)
  assert.equal(v.sampled, 25)
  assert.equal(v.missing, 3)
  assert.equal(v.coarse, 11)
  assert.equal(v.pending, 13)
  assert.equal(v.internal, '1426×892')
  assert.equal(v.output, '2311×1444')
})

test('The World dialog and background intervals never count, ordinary stalls survive and new departures reset', () => {
  const log = cadence()
  log.submit(0, 4)
  log.submit(15, 20)
  log.interrupt()
  log.submit(14_000, 14_005)
  log.submit(14_200, 14_275)
  assert.equal(log.snapshot().span, 286)
  assert.equal(log.snapshot().p95, 270)
  assert.equal(log.snapshot().slow, 1)
  log.submit(26_000, 26_100)
  assert.equal(log.snapshot().worst, 11_825)
  assert.equal(log.snapshot().intervals, 1)
  log.reset('other')
  log.submit(26_300, 26_304)
  assert.equal(log.snapshot(), undefined)
})

test('Only the most recent intervals contribute to percentiles across a ring wrap', () => {
  const log = cadence()
  log.submit(0, 1)
  let time = 1000
  for (let i = 0; i < 600; i++) {
    time += i < 120 ? 500 : i % 10 ? 8 : 24
    log.submit(time - 5, time)
  }
  assert.deepEqual([log.snapshot().intervals, log.snapshot().median, log.snapshot().p95, log.snapshot().worst], [480,8,24,24])
  for (let i = 1; i <= 250; i++) log.submit(time + i * 50 - 3, time + i * 50)
  assert.equal(log.snapshot().intervals, 200)
  assert.equal(log.snapshot().rate, 20)
  assert.equal(log.snapshot().loop, 3)
})

test('A checkout supersedes an archive label, including staged and untracked source edits', t => {
  const dir = mkdtempSync(join(tmpdir(), 'gravity-src-'))
  t.after(() => rmSync(dir, { force: true, recursive: true }))
  const git = (...args) => execFileSync('git', args, { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
  const source = join(dir, 'apps/web/sandbox.html')
  mkdirSync(join(dir, 'apps/web'), { recursive: true })
  writeFileSync(source, 'initial')
  assert.equal(buildRevision(dir, '/home/private'), 'Unversioned')
  assert.equal(buildRevision(dir, 'f0a79eb2009970f9d0e35e1aaf1658ffe943f0f3'), 'f0a79eb20')
  git('init', '-q')
  git('add', '.')
  git('-c', 'user.name=Flight', '-c', 'user.email=test@example.invalid', '-c', 'commit.gpgSign=false', 'commit', '-qm', 'first')
  const hash = git('rev-parse', 'HEAD').slice(0,9)
  assert.equal(buildRevision(dir, 'ff00ff00f'), hash)
  writeFileSync(join(dir, 'apps/web/new.ts'), 'new')
  assert.equal(buildRevision(dir), hash + ' + edits')
  rmSync(join(dir, 'apps/web/new.ts'))
  writeFileSync(source, 'changed')
  git('add', '.')
  assert.equal(buildRevision(dir), hash + ' + edits')
})
