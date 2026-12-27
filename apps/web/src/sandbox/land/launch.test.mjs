import assert from 'node:assert/strict'
import test from 'node:test'
import { crew, launchTiles } from '../view/crew.ts'
import { emptySeat, seating } from '../simulation/survey.ts'

test('claimed opening jobs compete on chart zero before unrelated queued scenery', (t) => {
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
  assert.equal(workers.filter((w) => !w.closed).length, 3)
  team.dispose()
})
