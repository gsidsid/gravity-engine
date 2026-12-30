import { existsSync } from 'node:fs'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { EMBER, placeEmbers } from '../src/sandbox/light/embers.ts'

const hook = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name === '../light/pipeline')
        return { shortCircuit: true, url: 'data:text/javascript,export const pipelineOf=s=>s.pipe' }
      if (name.endsWith('.json')) return { ...next(name, context), importAttributes: { type: 'json' } }
      if (name.startsWith('.') && !/\.(ts|js)$/.test(name))
        name += existsSync(new URL(name + '.ts', context.parentURL)) ? '.ts' : '/index.ts'
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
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
