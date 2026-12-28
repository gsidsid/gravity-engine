import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { EMBER, placeEmbers } from '../src/sandbox/light/embers.ts'

const hook = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.endsWith('/urban/illuminance.ts')) {
      if (name === '../light/pipeline')
        return { shortCircuit: true, url: 'data:text/javascript,export const pipelineOf=s=>s.pipe' }
      if (name === '../light/embers') name += '.ts'
      if (name.startsWith('@babylonjs/core/')) name += '.js'
    }
    return next(name, context)
  },
})
const { streetLighting } = await import('../src/sandbox/urban/illuminance.ts')
hook.deregister()

const fitting = (x, y, z, k) => [x, y, z, 1000, k, .7, .5, .25, 0, -1, 0, 0]
const base = [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]

test('local lamps match a complete placement filtered at the transformed fitting', () => {
  const eye = { x: 0, y: 327, z: 0 }
  const within = { eye, radius2: 327 ** 2 }
  const sources = Float32Array.from([
    ...fitting(0, 0, 0, 1), ...fitting(0, -.00001, 0, 2), ...fitting(0, .00001, 0, 3),
    ...fitting(327, 327, 0, 4), ...fitting(0, 654, 0, 5), ...fitting(0, 327, -327, 6),
    ...fitting(101, 3, 203, 7),
  ])
  const poses = Float32Array.from([
    ...base,
    0,0,1,0, .25,.7,.2,0, 1.2,.3,.1,0, -242,267,-122,1,
    0,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1,
  ])
  const all = [], local = [], expected = []
  for (let i = 0; i < poses.length; i += 16) {
    placeEmbers(sources, poses, i, all)
    placeEmbers(sources, poses, i, local, within)
  }
  for (let i = 0; i < all.length; i += EMBER) {
    const x = all[i], y = all[i+1] - 327, z = all[i+2]
    if (x*x + y*y + z*z <= within.radius2) expected.push(...all.slice(i, i + EMBER))
  }
  assert.deepEqual(expected.slice(0, 5*EMBER).filter((_, i) => i % EMBER === 4), [1, 3, 4, 5, 6])
  assert.deepEqual(local, expected)
})

test('rank ties keep survey order through intervening rejects, switching sources and wet reflections', () => {
  const pipe = { lamps: new Set(), haze: { local: new Set() } }
  let dispose
  const lighting = streetLighting({
    getScene: () => ({ pipe }),
    computeWorldMatrix: () => ({ m: base }),
    onDisposeObservable: { addOnce: f => { dispose = f } },
  })
  const [active] = pipe.haze.local
  const poses = Float32Array.from(base)
  const eye = { x: 0, y: 0, z: 0 }
  const hall = {
    sources: Float32Array.from(Array.from({ length: 514 }, (_, i) =>
      [...fitting(0, 328, 0, 0), ...fitting(0, 10, 0, i + 1)]).flat()),
    lightPlacements: { stakes: poses, offsets: [0] },
  }
  const road = { data: poses, count: 16, sources: Float32Array.from(fitting(0, 10, 0, 999)) }
  const survey = () => { lighting.survey([hall, road], eye); lighting.update(.26) }
  survey()
  assert.equal(active.count, 480)
  assert.equal(active.data[479 * EMBER + 4], 480)
  assert.deepEqual([...pipe.lamps].map(l => l.color[0]), [1, 2, 3, 4].map(i => .012 / 179 * 1000 * i))
  hall.sources = hall.sources.subarray(-EMBER)
  survey()
  assert.equal(active.count, 2)
  assert.deepEqual([active.data[4], active.data[EMBER + 4]], [514, 999])
  eye.y = -318
  survey()
  assert.equal(active.count, 0)
  for (const lamp of pipe.lamps) assert.equal(lamp.reach, 0)
  dispose()
  assert.equal(pipe.lamps.size + pipe.haze.local.size, 0)
})

test('a moving street survey retains the exact stable prefix of all transformed lamps', () => {
  const pipe = { lamps: new Set(), haze: { local: new Set() } }
  const lighting = streetLighting({
    getScene: () => ({ pipe }),
    onDisposeObservable: { addOnce() {} },
  })
  const [active] = pipe.haze.local
  const matrix = Float32Array.from(base)
  const sources = new Float32Array(8200 * EMBER)
  const road = { data: matrix, count: 16, sources }
  for (const n of [479, 480, 481, 8192, 8193, 8200, 500, 0]) {
    const eye = { x: 1, y: n % 7, z: 3 }
    matrix[12] = n % 9
    for (let j = 0; j < n; j++) {
      const row = fitting(2, 21, 7, j + 1)
      row[3] = n === 8192 ? j + 1 : n === 8193 ? n - j : 10 + j * 53 % 23
      if (n === 8200) {
        row[0] = j % 3 ? j % 231 : 380
        row[8] = j % 5 - 2
        row[3] *= 20
      }
      sources.set(row, j * EMBER)
    }
    road.sources = sources.subarray(0, n * EMBER)
    const rows = [], ordered = []
    placeEmbers(road.sources, matrix, 0, rows, { eye, radius2: 327 ** 2 })
    for (let i = 0; i < rows.length; i += EMBER) {
      const x = rows[i] - eye.x, y = rows[i+1] - eye.y, z = rows[i+2] - eye.z
      const aimed = x * rows[i+8] + y * rows[i+9] + z * rows[i+10]
      const score = rows[i+3] * (aimed > 1 ? .18 : 1) / (x*x + y*y + z*z + 28)
      if (score >= .002) ordered.push({ score, i })
    }
    const full = ordered.sort((a,b) => b.score - a.score).slice(0, 480)
    const expected = Float32Array.from(full.flatMap(({i}) => rows.slice(i, i + EMBER)))
    lighting.survey([road], eye)
    assert.equal(active.count, full.length)
    assert.deepEqual(active.data.subarray(0, expected.length), expected)
  }
})
