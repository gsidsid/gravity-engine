import { contactDevice } from './contact-device.mjs'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Scene } from '@babylonjs/core/scene.js'
import { initSync, landscape } from '../src/pkg/gravity.js'
import { grid } from '../src/sandbox/land/field.ts'
import { groundOf } from '../src/sandbox/land/groundwork.ts'
import { globe, goTo } from '../src/sandbox/simulation/body.ts'
import { unpack } from '../src/sandbox/simulation/survey.ts'

// Exercise the real handoff and ShaderMaterial uniforms without a canvas.
const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/[.](ts|json|js)$/.test(name)) name += '.ts'
    }
    if (name.endsWith('.json')) return { ...next(name, context), importAttributes: { type: 'json' } }
    return next(name, context)
  },
  load(url, context, next) {
    if (url.endsWith('/sandbox/light/pipeline.ts'))
      return { format: 'module', shortCircuit: true, source: 'export const pipelineOf = s => s.metadata?.light' }
    if (/\/sandbox\/(land|ocean)\/index\.ts$/.test(url))
      return { format: 'module-typescript', shortCircuit: true, source: 'import.meta.env = {DEV:false}\n' + readFileSync(new URL(url), 'utf8') }
    return next(url, context)
  },
})
const { createLand } = await import('../src/sandbox/land/index.ts')
const { createOcean } = await import('../src/sandbox/ocean/index.ts').finally(() => hooks.deregister())

async function terrain(t) {
  initSync({ module: readFileSync(new URL('../src/pkg/gravity_bg.wasm', import.meta.url)) })
  const site = { theme: 'meadow', seed: 2026, port: false, place: [-800000, 1880000], globe: true }
  goTo(site)
  const key = JSON.stringify(site), data = groundOf(site, unpack(landscape(key, false, 0, 0)), [0, 0])
  const engine = new NullEngine(), scene = new Scene(engine)
  await contactDevice(t,engine)
  scene.metadata = { light: { frame: { weather: { rain: 0 } } } }
  engine.updateTextureData = () => {}
  engine.createRawTexture2DArray = (pixels, w, h, layers, ...args) => engine.createRawTexture(pixels, w, h, ...args)
  const pixels = new Uint8Array(16)
  const paint = { skin: pixels, crags: pixels, veins: pixels, gravel: pixels, roof: pixels, climates: pixels }
  return {site,key,data,engine,scene,paint}
}

test('the coast follows the displayed contact width through a late survey, loss of support and rebind', async t => {
  const {key,data,engine,scene,paint} = await terrain(t)
  const a = unpack(landscape(key, true, -3568, -500)), b = unpack(landscape(key, true, -3744, -528))
  const land = createLand(scene, data, () => {}, undefined, undefined, undefined, { geometry: grid(data), paint })
  const ocean = createOcean(scene)
  t.after(() => { ocean.dispose(); land.dispose(); scene.dispose(); engine.dispose() })
  const ground = scene.getMaterialByName('Contact ecology')
  // Both shader modules loaded before switching the flight to this globe.
  // A root 2 km away must drop two metres on this survey.
  for (const m of [ground, scene.getMaterialByName('Mountain ecology')]) {
    assert.equal(m._floats.curvature, .5 / globe.radius_m)
    assert.equal(m._floats.curvature * 2000 ** 2, 2)
  }
  const water = scene.getMaterialByName('Swell and whitecaps')
  const bind = () => ocean.setGround(land.heights, land.above, land.seabed)
  bind()
  const band = water._vectors4.contactBand
  assert.ok(band.asArray().every(x => x === 0))
  let ready = false, settled = true
  const heights = new Float32Array(65 * 65).fill(12)
  const tile = { heights, drawn: { heights } }
  const tiles = land.terrain.tiles
  t.mock.method(tiles, 'fine', x => ready || x >= a.east[0])
  t.mock.method(tiles, 'finestVisible', () => settled ? tile : undefined)
  const check = (survey, width, share) => {
    assert.equal(water._vectors4.contactBand, band)
    assert.deepEqual(band.asArray(), [survey.east[0], survey.south[0], 256 / width, share])
    assert.equal(ground._vectors4.contactBounds.z - ground._vectors4.contactBounds.x, width)
    assert.equal(ground._floats.contactShare, share)
  }
  ocean.setSeabed(a, data.sea, true)
  land.setDetail(a, 1)
  check(a, 160, 1)
  assert.equal(land.displayedHeight(-3568, -500), a.vertices[4 * (128 * 257 + 128)])
  ocean.setSeabed(b, data.sea, true)
  land.setDetail(b)
  check(a, 160, 1)
  assert.notEqual(water._vectors4.shallowsBox.x, band.x)
  ready = true
  land.setDetail(b, .65)
  check(b, 160, .65)
  assert.equal(water._vectors4.shallowsBox.x, band.x)
  settled = false
  land.setDetail(b)
  check(b, 256, .65)
  settled = true
  land.setDetail(b, 1)
  check(b, 256, 1) // No late shrinking on a stationary lens.
  ocean.setGround(land.heights)
  assert.equal(water._vectors4.contactBand.z, 0)
  bind()
  check(b, 256, 1)
  land.setDetail()
  assert.ok(band.asArray().every(x => x === 0))
})

test('moving the vegetation window retains the exact gravel map and outstanding worker route', async t => {
  const {site,key,data,engine,scene,paint} = await terrain(t)
  const live = new Set(), requests = []
  const make = (id, data, previous) => {
    const ask = (x,z) => requests.push([id,x,z])
    const land = createLand(scene,data,()=>{},undefined,undefined,ask,{geometry:grid(data),paint},undefined,previous)
    live.add(land)
    return land
  }
  function retire(land) { land.dispose(); live.delete(land) }
  t.after(() => { for (const land of live) land.dispose(); scene.dispose(); engine.dispose() })
  const first = make(0,data)
  const {tiles,pebbles} = first.terrain
  const {pebbled,pebbledFrame} = pebbles
  const disposal = t.mock.method(pebbled,'dispose')
  const upload = t.mock.method(pebbled,'update',()=>{})
  t.mock.getter(tiles,'movable',()=>true)
  t.mock.method(tiles,'height',()=>0)
  t.mock.method(tiles,'update',()=>{})
  const at = [128,-256], moved = groundOf(site,unpack(landscape(key,false,...at)),at)
  const next = make(1,moved,first.terrain)
  assert.equal(next.terrain,first.terrain)
  const eye = {x:96,y:40,z:-48}
  first.follow(eye)
  next.follow(eye)
  assert.deepEqual(requests,[[0,32,-16]])
  next.takeTerrain()
  retire(first)
  assert.equal(disposal.mock.callCount(),0)
  next.follow({...eye,x:192})
  assert.equal(requests.length,1)
  const pixels = new Uint8Array(192*192*4)
  next.receiveGravel(32,-16,pixels)
  assert.equal(upload.mock.calls[0].arguments[0],pixels)
  assert.deepEqual(pebbledFrame.asArray(),[96,-48,576,1])
  const discarded = make(2,data,next.terrain)
  assert.equal(discarded.terrain, next.terrain)
  discarded.follow({...eye,x:192})
  retire(discarded)
  assert.equal(requests.length,1)
  assert.equal(disposal.mock.callCount(),0)
  next.follow(eye)
  next.follow({...eye,x:192,y:301})
  assert.equal(requests.length,1)
  next.follow({...eye,x:192})
  assert.deepEqual(requests,[[0,32,-16],[0,64,-16]])
  assert.notEqual(make(3,data).terrain.pebbles,pebbles)
  retire(next)
  assert.equal(disposal.mock.callCount(),1)
})
