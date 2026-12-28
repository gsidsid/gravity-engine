import assert from 'node:assert/strict'
import test from 'node:test'
import { mix } from '../src/sandbox/land/groundwork.ts'
import { goTo } from '../src/sandbox/simulation/body.ts'
import { emptySeat, seating } from '../src/sandbox/simulation/survey.ts'
import { siteFor, worldFor } from '../src/sandbox/simulation/worlds.ts'
import { crew } from '../src/sandbox/view/crew.ts'
import { paintFor } from '../src/sandbox/view/paint.ts'

const buffers = v => ArrayBuffer.isView(v) ? [v.buffer] :
  v && typeof v === 'object' ? Object.values(v).flatMap(buffers) : []
const at = mission => worldFor({ mission, ...siteFor(mission) })

test('only seed and woodland change the material bytes on the versioned shelf', async t => {
  t.after(() => goTo())
  const entries = new Map(), writes = [], reads = []
  async function request(world, soilOnly = false) {
    const reply = await paintFor({ kind: 'paint', world, soilOnly },
      async key => {
        reads.push(key)
        return structuredClone(entries.get(key))
      },
      async (key, value) => {
        writes.push(key)
        entries.set(key, structuredClone(value))
      })
    // Transferring the worker response must leave the next worker a complete copy.
    const transfer = buffers(reply)
    const result = structuredClone(reply, { transfer })
    assert.ok(transfer.every(b => b.byteLength === 0))
    return result
  }
  const dry = at('dustport'), forest = at('forest')
  const rock = mix(dry.theme, dry.seed)
  const wood = mix(forest.theme, forest.seed)
  assert.ok(!rock.soil && wood.soil)
  goTo(dry)
  assert.deepEqual((await request(dry)).paint, rock)
  assert.equal(writes.length, 1)
  const common = writes[0]
  goTo({ mission: 'rings' })
  for (const w of [at('ice'), at('snowport'), at('dune'), at('marsh'), { ...dry, town: true, port: false, day: 190 }]) {
    assert.deepEqual((await request(w)).paint, rock)
  }
  assert.equal(writes.length, 1)
  reads.length = 0
  const extra = await request(forest, true)
  assert.deepEqual(extra, { kind: 'paint', soil: wood.soil })
  const soil = writes[1]
  assert.notEqual(soil, common)
  assert.deepEqual(reads, [soil])
  goTo()
  for (const w of [at('spaceport'), at('meadow'), { ...forest, globe: undefined, day: 0 }]) {
    assert.deepEqual((await request(w)).paint, wood)
  }
  assert.deepEqual(writes, [common, soil])
  // Either half can be evicted independently by the shared quota.
  for (const key of [soil, common]) {
    entries.delete(key)
    assert.deepEqual((await request(forest)).paint, wood)
  }
  assert.deepEqual(writes, [common, soil, soil, common])
  const other = (await request({ ...forest, seed: 0 })).paint
  assert.notDeepEqual(other.veins, wood.veins)
  assert.notDeepEqual(other.soil.surface, wood.soil.surface)
  assert.equal(entries.size, 4)
  assert.deepEqual((await request(forest)).paint, wood)
})

test('overlapping surveys share the common layers, preserving both views and changing seeds safely', t => {
  const old = globalThis.Worker, pending = [], painted = [], requests = []
  globalThis.Worker = class {
    postMessage(q) { if (q.kind !== 'retire') pending.push([this, q]) }
    terminate() {}
  }
  const dry = { theme: 'badlands', seed: 2026, port: false }
  const forest = { ...dry, theme: 'alpine', place: [1, 2] }
  const team = crew(dry, r => { if (r.kind === 'terrain') painted.push(r.made.paint) }, assert.fail)
  t.after(() => { team.dispose(); globalThis.Worker = old })
  function drain() {
    while (pending.length) {
      const [worker, q] = pending.shift()
      let data = { kind: q.kind, tile: q.tile, geometry: {} }
      if (q.kind === 'terrain') data = { kind: q.kind, part: q.part, data: {
        east: new Float64Array(), vertices: new Float32Array(), biomes: new Float32Array(), soils: new Uint8Array(),
      } }
      if (q.kind === 'seat') data = { kind: q.kind, from: q.from, strip: q.strip,
        ...emptySeat((q.end - q.from) * (q.strip?.[1] ?? seating.rows)) }
      if (q.kind === 'paint') {
        requests.push([q.world.seed, !!q.soilOnly])
        const soil = q.world.theme === 'alpine' ? { surface: [q.world.seed] } : undefined
        data = q.soilOnly ? { kind: q.kind, soil } : { kind: q.kind, paint: { veins: [q.world.seed], soil } }
      }
      worker.onmessage({ data })
    }
  }
  drain()
  team.move([0, 0], forest)
  const slot = pending.findIndex(([, q]) => q.kind === 'paint')
  assert.ok(slot >= 0)
  const [soil] = pending.splice(slot, 1)
  assert.equal(soil[1].soilOnly, true)
  drain()
  assert.equal(painted.length, 1)
  assert.throws(() => team.move([0, 0], dry), /under way/)
  pending.push(soil)
  drain()
  for (const world of [dry, forest, { ...forest, seed: 9 }, { ...dry, seed: 9 }]) {
    team.move([0, 0], world)
    drain()
  }
  assert.deepEqual(requests, [[2026, false], [2026, true], [9, false]])
  const [a, b, c, d, e, f] = painted
  assert.equal(a.veins, b.veins)
  assert.equal(a.soil, undefined)
  assert.deepEqual(b.soil.surface, [2026])
  assert.equal(a, c)
  assert.equal(b, d)
  assert.deepEqual(e.soil.surface, [9])
  assert.deepEqual(e.veins, [9])
  assert.equal(e.veins, f.veins)
  assert.equal(f.soil, undefined)
})
