import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { replayIndex } from '../scripts/renderer-report.mjs'

function recording(dir, folder, site, frames = 1) {
  const root = join(dir, folder)
  mkdirSync(root)
  writeFileSync(join(root, 'frames.json'), JSON.stringify({
    site,
    params: { realtime: false },
    frames: Array.from({ length: frames }, (_, frame) => ({ frame, at: frame, ms: 16 * frame })),
    sheets: { total: Math.ceil(frames / 64) },
    faults: [],
    summary: {},
  }))
  writeFileSync(join(root, 'frames-0.jpg'), '')
}

function temporary(t) {
  const dir = mkdtempSync(join(tmpdir(), 'gravity-film-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}

test('replay a World coordinate flight alongside earlier labels without changing either folder', t => {
  const dir = temporary(t)
  const site = '?start=air&at=-0.8,1.88,133&heading=278&time=12:45&weather=92'
  const coast = '_start_air_at_-0.8,1.88,133_heading_278_time_12_45_weather_92-sweep-535-68341-chase-2x-gpu'
  const legacy = 'dustport_stand_C4-sweep-535-68341'
  recording(dir, coast, site)
  recording(dir, legacy, 'dustport&stand=C4')
  for (const name of ['.archive', 'next#take', 'record%20one', 'one?two']) recording(dir, name, 'other')
  replayIndex(dir)
  const index = readFileSync(join(dir, 'flights.js'), 'utf8')
  const rows = JSON.parse(index.slice('window.flights='.length).trim().slice(0, -1))
  assert.deepEqual(rows.map(r => r.folder).sort(), [coast,legacy].sort())
  assert.equal(rows.find(r => r.folder === coast).site, site)
  assert.match(readFileSync(join(dir, 'index.html'), 'utf8'), /src="flights.js"/)
})

test('a missing sheet in a World replay reaches the same validation as a named flight', t => {
  const dir = temporary(t)
  recording(dir, '_start_air_at_52.0689,-17.6629,205-sweep-2140-68341', '?start=air&at=52.0689,-17.6629,205', 65)
  assert.throws(() => replayIndex(dir), /Missing sheet 1/)
})
