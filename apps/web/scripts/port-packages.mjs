// Run with Node 24 after tools/wasm.sh. A fresh WASM instance for each mode
// prevents the ordinary in-memory world cache from masking a package mismatch.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { gzipSync, gunzipSync } from 'node:zlib'
import { siteFor, worldFor } from '../src/sandbox/simulation/worlds.ts'

const module = new WebAssembly.Module(readFileSync(new URL('../src/pkg/gravity_bg.wasm', import.meta.url)))
const digest = v => createHash('sha256').update(v).digest('hex')

async function survey(mission, key, archive) {
  const mode = archive ? 'release' : 'procedural'
  const api = await import('../src/pkg/gravity.js?' + mission + '-' + mode)
  api.initSync({ module })
  const start = performance.now()
  if (archive) {
    api.lay_roads(key, archive.roads)
    api.lay_city(key, gunzipSync(archive.city))
  }
  const site = api.site_plan(key)
  const elapsed = Math.round(performance.now() - start)
  const terrain = api.terrain_plan(key)
  const roads = api.planned_roads(key)
  const data = api.planned_city(key)
  const chart = [site, terrain, roads, data].map(digest)
  const city = archive?.city ?? gzipSync(data, { level: 6 })
  console.log(JSON.stringify({ mission, mode, elapsed, bytes: city.length, chart }))
  return { chart, city, roads }
}

const selected = process.argv.slice(2)
const all = ['spaceport', 'dustport', 'snowport']
for (const mission of selected.length ? selected : all) {
  assert(all.includes(mission))
  const key = JSON.stringify(worldFor({ mission, ...siteFor(mission) }))
  const original = await survey(mission, key)
  const replay = await survey(mission, key, original)
  assert.deepEqual(replay.chart, original.chart, 'Different site, terrain, roads or ordered contact archive')
}
