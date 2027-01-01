import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { cadence } from '../src/sandbox/renderer/cadence.ts'
import { displayPreference, displayRatio } from '../src/sandbox/renderer/presentation.ts'
import { buildRevision } from '../scripts/revision.ts'

test('the two display limits preserve the window shape and leave smaller screens alone', () => {
  for (const [w,h] of [[1440,900], [900,1440], [2560,1440], [3840,2160]]) {
    for (const [rate, pixels] of [[false,3340000], [true,1450000]]) {
      const d = displayRatio(w,h,2,rate)
      assert.ok(Math.abs(w*h*d*d - pixels) < .001)
      assert.ok(d <= 2)
    }
  }
  for (const rate of [true,false]) {
    assert.equal(displayRatio(1280,720,1,rate),1)
    assert.equal(displayRatio(375,812,3,rate),2)
    assert.equal(displayRatio(0,0,0,rate),1)
  }
})

test('a display preference survives reload when possible and works in memory with storage blocked', () => {
  let reads = 0
  const data = new Map([['other', 'flight']])
  const store = () => ({
    getItem(k) { reads++; return data.get(k) },
    setItem(k,v) { data.set(k,v) },
    removeItem(k) { data.delete(k) },
  })
  const first = displayPreference(store)
  assert.equal(first.preferRate,false)
  first.preferRate = true
  const loaded = displayPreference(store)
  for (let i=0;i<1000;++i) assert.equal(loaded.preferRate,true)
  assert.equal(reads,2)
  loaded.preferRate = false
  assert.equal(displayPreference(store).preferRate,false)
  assert.deepEqual([...data], [['other','flight']])
  const unavailable = displayPreference(() => { throw Error('Storage unavailable') })
  assert.equal(unavailable.preferRate,false)
  unavailable.preferRate = true
  assert.equal(unavailable.preferRate,true)
})

test('one percent low counts each long frame and uses the mean of the slowest intervals', () => {
  const log = cadence()
  log.submit(0,1)
  for (let i=1;i<=99;i++) log.submit(16*i,16*i+1)
  log.submit(1600,1625)
  assert.equal(log.snapshot().low1Fps,25)
  log.submit(1635,1685)
  assert.equal(log.snapshot().low1Fps,20)
})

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
  assert.equal(v.timelyMs, 0)
  assert.equal(v.readyMs, 0)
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

test('Time on budget accounts for stalls and the union of missing detail and building', () => {
  const log = cadence()
  const ready = { covered: true, lensReady: true }
  log.submit(0, 1)
  log.submit(4, 21, ready)
  log.submit(25, 41, { covered: false, lensReady: true })
  log.submit(47, 61, { covered: true, lensReady: false })
  log.submit(65, 81, ready, true)
  log.submit(84, 101, { covered: false, lensReady: false }, true)
  log.submit(302, 321, ready)
  // In orbit only the reported scenery wait applies.
  log.submit(329, 341)
  log.submit(348, 361, undefined, true)
  const a = log.snapshot()
  assert.equal(a.span, 360)
  assert.equal(a.timelyMs, 140)
  assert.equal(a.readyMs, 40)
  assert.equal(a.sampled, 6)
  assert.deepEqual(log.snapshot(), a)
})

test('Exact budget, overrun, interruption and ring wrap use the same elapsed window', () => {
  const log = cadence()
  let t = 8_000_000
  log.submit(t - 1, t)
  for (let i = 0; i < 600; ++i) {
    t += 12
    log.submit(t - 8, t, undefined, i < 120)
  }
  assert.equal(log.snapshot().readyMs, 480 * 12)
  log.interrupt()
  t += 60_000
  log.submit(t - 1, t)
  log.submit(t, t + 1000 / 30)
  const x = log.snapshot()
  assert.equal(x.readyMs, x.span)
  t += 1000 / 30
  log.submit(t, t + 34)
  assert.ok(Math.abs(log.snapshot().timelyMs - (478 * 12 + 1000 / 30)) < 1e-6)
  log.submit(t + 35, t + 10_500)
  assert.equal(log.snapshot().readyMs, 0)
  assert.equal(log.snapshot().timelyMs, 0)
  log.reset('Metal')
  assert.equal(log.snapshot(), undefined)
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
