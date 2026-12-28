import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { ground_seat, ground_tile, initSync, planted_tile, planting_rows } from '../../pkg/gravity.js'
import { emptySeat, seating, unseat } from '../simulation/survey.ts'
import { siteFor, worldFor } from '../simulation/worlds.ts'
import { crew } from './crew.ts'
import { putSeat, seatBands } from './seating.ts'
import { plantingAt, splitPlanting } from './seatTiles.ts'

initSync({ module: readFileSync(new URL('../../pkg/gravity_bg.wasm', import.meta.url)) })
const { half, rows, step } = seating
const square = () => emptySeat(rows * rows)
const bytes = view => Buffer.from(view.buffer, view.byteOffset, view.byteLength)
const same = (a, b) => assert.equal(Buffer.compare(bytes(a), bytes(b)), 0)

test('wet, rocky, frozen and dry planting rows reproduce every terrain byte including the normal ring', () => {
  for (const [mission, x, z] of [['marsh', -1, 0], ['forest', -2, -3], ['ice', 2, -1], ['badlands', 0, 1]]) {
    const key = JSON.stringify(worldFor({ mission, ...siteFor(mission) }))
    const tile = { level: 1, x, z }, place = [x, z].map(i => (i * 64 + 32) * step)
    const expected = ground_tile(key, 1, x, z)
    const grid = square()
    assert.equal(plantingAt(grid, place, tile), undefined)
    // Draw the tile while its north rows are still on another worker.
    for (const [a, b] of [[19, 67], [0, 19]]) {
      const band = splitPlanting(planting_rows(key, 33, a, b, ...place))
      const original = unseat(ground_seat(key, 2, 33, a, b, ...place))
      same(band.heights, original.heights)
      same(band.cover, original.cover)
      assert.notEqual(band.heights.buffer, band.field.buffer)
      assert.equal(band.cover.buffer.byteLength, original.cover.buffer.byteLength)
      putSeat(grid, { ...band, from: half - 33 + a, strip: [half - 33, 67] })
      const shared = plantingAt(grid, place, tile)
      assert.ok(shared)
      same(planted_tile(key, x, z, shared), expected)
    }
    for (const level of [-2, -1, 0, 2, 3]) {
      assert.equal(plantingAt(grid, place, { ...tile, level }), undefined)
    }
    assert.equal(plantingAt(grid, [place[0] + 8, place[1]], tile), undefined)
    assert.equal(plantingAt(grid, place, { ...tile, x: x + 6 }), undefined)
    const moved = square(), at = [place[0] - 4352, place[1] + 640]
    const { carry } = seatBands(moved, at, false, () => {}, grid, place)
    while (!carry()) { /* copy the overlap in production-sized increments */ }
    const shared = plantingAt(moved, at, tile)
    assert.ok(shared)
    same(planted_tile(key, x, z, shared), expected)
    assert.throws(() => planted_tile(key, x, z, shared.subarray(1)))
  }
  assert.throws(() => splitPlanting(new Uint8Array(45)))
})

test('a worker can transfer an overlap exactly once and a replacement chart never sees it', t => {
  const previous = globalThis.Worker, pending = [], published = []
  const world = { theme: 'ice', seed: 50, port: false }
  const tile = { level: 1, x: -1, z: -1 }
  globalThis.Worker = class {
    postMessage(request, transfer) {
      if (request.kind !== 'retire') pending.push({ worker: this, request, transfer })
    }
    terminate() {}
  }
  const team = crew(world, reply => published.push(reply), assert.fail)
  t.after(() => { team.dispose(); globalThis.Worker = previous })
  function finish() {
    while (pending.length) {
      const { worker, request: q } = pending.shift()
      let data = { kind: q.kind, tile: q.tile, geometry: {}, paint: {} }
      if (q.kind === 'terrain') data = { kind: q.kind, part: q.part, data: {
        east: new Float64Array(), vertices: new Float32Array(), biomes: new Float32Array(), soils: new Uint8Array(),
      } }
      if (q.kind === 'seat') {
        const n = (q.end - q.from) * (q.strip?.[1] ?? rows)
        data = { kind: q.kind, ...emptySeat(n), from: q.from, strip: q.strip, field: new Uint8Array(13 * n).fill(1) }
      }
      worker.onmessage({ data })
    }
  }
  finish()
  assert.equal(published.find(p => p.kind === 'seat').field, undefined)
  team.ask({ kind: 'tile', world: { ...world }, tile })
  const { request, transfer } = pending[0]
  assert.equal(transfer.length, 1)
  assert.equal(transfer[0], request.planting.buffer)
  structuredClone(request, { transfer })
  assert.equal(request.planting.byteLength, 0)
  finish()
  team.ask({ kind: 'tile', world, tile })
  assert.equal(pending[0].request.planting.byteLength, 67 * 67 * 40)
  finish()
  team.move([0, 0], { ...world, seed: 51 })
  finish()
  team.ask({ kind: 'tile', world, tile })
  assert.equal(pending[0].request.planting, undefined)
})
