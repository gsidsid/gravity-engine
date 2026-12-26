import { strict as assert } from 'node:assert'
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { test } from 'node:test'

const root = new URL('../public/sandbox/audio/field/', import.meta.url)
const { version, clips } = JSON.parse(readFileSync(new URL('manifest.json', root)))
const beds = [
  'air',
  'buffet',
  'reentry',
  'rattle',
  'wind',
  'rain',
  'sleet',
  'grit',
  'water',
  'port',
  'machinery',
  'hydraulics',
]
const strikes = [
  'touchdown',
  'skid',
  'crash',
  'splash',
  'bay',
  'thunder',
  'clank',
  'creak',
  'latch',
  'suspension',
  'thermal',
  'chain',
]

test('all flight layers and one-shots map to padded, disjoint local samples', () => {
  assert.equal(version, 1)
  assert.deepEqual(Object.keys(clips).sort(), [...beds, ...strikes].sort())
  const intervals = new Map()
  for (const [key, clip] of Object.entries(clips)) {
    const { start, duration, loop, gain, file } = clip
    assert.match(file, /^[a-z0-9_-]+\.mp3$/)
    assert.equal(loop, beds.includes(key), key)
    assert.ok([start, duration, gain].every(Number.isFinite), key)
    assert.ok(start >= 0.12 && duration > 0 && duration <= 60 && start + duration <= 180, key)
    assert.ok(gain > 0 && gain <= 4, key)
    if (loop) {
      // Keep wraps aligned to whole MP3 frames and physical output samples.
      assert.ok(duration >= 5, key)
      for (const hz of [44100, 48000, 32000 / 1152]) {
        const n = duration * hz
        assert.ok(Math.abs(n - Math.round(n)) < 1e-7, key)
      }
    }
    if (!intervals.has(file)) intervals.set(file, [])
    intervals.get(file).push([start, start + duration])
  }
  for (const [file, list] of intervals) {
    list.sort(([a], [b]) => a - b)
    for (let i = 1; i < list.length; i++)
      assert.ok(list[i][0] - list[i - 1][1] >= 0.24 - 1e-6, file + ' needs two guards')
  }
  assert.equal(new Set(beds.map((key) => clips[key].duration)).size, beds.length)
})

test('game library is complete and under two megabytes', () => {
  const files = readdirSync(root).sort()
  const media = new Set(Object.values(clips).map((c) => c.file))
  assert.deepEqual(files, [...media, 'credits.txt', 'manifest.json'].sort())
  const fingerprints = new Set()
  for (const file of media) {
    const mp3 = readFileSync(new URL(file, root))
    assert.ok(mp3.byteLength > 1024 && (mp3.toString('ascii', 0, 3) === 'ID3' || mp3[0] === 255), file)
    fingerprints.add(createHash('sha256').update(mp3).digest('hex'))
  }
  assert.equal(fingerprints.size, media.size, 'duplicate media')
  const total = files.reduce((n, file) => n + statSync(new URL(file, root)).size, 0)
  assert.ok(total <= 2_000_000, total + ' bytes')
})
