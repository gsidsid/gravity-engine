import assert from 'node:assert/strict'
import test from 'node:test'
import { crew, launchTiles } from '../view/crew.ts'
import { emptySeat, seating } from '../simulation/survey.ts'

test('claimed opening jobs compete on chart zero before unrelated queued scenery', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const Worker = globalThis.Worker
  const descriptor = Object.getOwnPropertyDescriptor(navigator, 'hardwareConcurrency')
  Object.defineProperty(navigator, 'hardwareConcurrency', { configurable: true, value: 12 })
  const pending = [],
    workers = [],
    tileOrder = []
  t.after(() => {
    globalThis.Worker = Worker
    if (descriptor) Object.defineProperty(navigator, 'hardwareConcurrency', descriptor)
    else delete navigator.hardwareConcurrency
  })
  globalThis.Worker = class {
    constructor() {
      workers.push(this)
    }
    postMessage(job) {
      if (job.kind === 'retire') {
        this.closed = true
        return
      }
      if (job.kind === 'tile') tileOrder.push(job.tile)
      pending.push([this, job])
    }
    terminate() {}
  }
  const spot = [-1800, 160],
    world = { theme: 'badlands', seed: 2026, port: false }
  const team = crew(world, () => {}, assert.fail, spot, true, spot)
  team.meet()
  const launch = launchTiles(spot)
  for (const tile of launch) team.ask({ world, kind: 'tile', tile, to: 0 })
  for (let x = 1; x <= 48; x++)
    team.ask({ world, kind: 'tile', tile: { level: 0, x, z: 0 }, to: 0 })
  while (pending.length) {
    const [worker, q] = pending.shift()
    const extra =
      q.kind === 'seat'
        ? emptySeat((q.end - q.from) * seating.rows)
        : q.kind === 'terrain'
          ? {
              data: {
                east: new Float64Array(),
                vertices: new Float32Array(),
                biomes: new Float32Array(),
                soils: new Uint8Array(),
              },
            }
          : { paint: {}, geometry: {} }
    worker.onmessage({ data: { ...q, ...extra } })
  }
  assert.deepEqual(
    tileOrder.filter((t) => t.level === 6),
    [
      { level: 6, x: -1, z: -1 },
      { level: 6, x: 0, z: -1 },
      { level: 6, x: -1, z: 0 },
      { level: 6, x: 0, z: 0 },
    ],
  )
  assert.deepEqual(tileOrder.slice(0, launch.length), launch)
  assert.equal(tileOrder.length, launch.length + 48)
  // One empty frame can still be followed by a new family. The launch
  // pool retires only after two late frames of uninterrupted idle.
  t.mock.timers.tick(159)
  assert.equal(workers.filter((w) => !w.closed).length, 7)
  t.mock.timers.tick(1)
  assert.equal(workers.filter((w) => !w.closed).length, 3)
  team.dispose()
})

test('both sizes of chart open with valid sibling groups up to the last metre', () => {
  for (const [port, top] of [[false, 6], [true, 8]]) {
    const half = 512 << top
    for (const x of [-half, -10, half - 1])
      for (const z of [-half, 0, half - 1]) {
        const tiles = launchTiles([x, z], port)
        assert.equal(tiles.length, 4 * (top + 1))
        for (let level = top; level >= 0; level--) {
          const group = tiles.filter((t) => t.level === level)
          const step = 512 << level, limit = 1 << (top - level)
          assert.equal(new Set(group.map((t) => [t.x, t.z].join())).size, 4)
          assert.ok(group.every((t) => t.x >= -limit && t.x < limit && t.z >= -limit && t.z < limit))
          assert.ok(group.some((t) => t.x === Math.floor(x / step) && t.z === Math.floor(z / step)))
        }
      }
  }
})
