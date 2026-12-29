// Run `node tests/resolve-stability.test.mjs --gpu` from apps/web for the
// production WebGPU compute pass without a full flight.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { withGPU } from './gpu-fixture.mjs'
import { pathGrid } from '../src/sandbox/light/pathGrid.ts'

const phases = Array.from({ length: 32 }, (_, i) => pathGrid(i))

test('the current nine source samples include the closest jittered pixel at both output scales', () => {
  for (const { jx, jy } of phases) {
    for (const [source, target, j] of [[1426, 2311, jx], [892, 1444, jy], [1280, 1280, jx]]) {
      for (let x = 0; x < target; x++) {
        const p = (x + .5) * source / target
        const nearest = Math.max(0, Math.min(source - 1, Math.floor(p + j)))
        assert.ok(Math.abs(nearest - Math.floor(p)) <= 1)
      }
    }
  }
})

async function checkProgram(phases) {
  const { engine, scene, read, Matrix, RawTexture, Constants } = window.fixture
  const { Temporal } = await import('/src/sandbox/light/temporal.ts')
  const temporal = new Temporal(engine)
  await temporal.prepared
  const w = 16, h = 10, W = 26, H = 16
  const observer = Matrix.Identity()
  const back = Matrix.FromArray([1,0,0,0, 0,1,0,0, 0,0,-1,-1, 0,0,-.1,0])
  const destination = engine.createRenderTargetTexture({ width: W, height: H }, {
    type: Constants.TEXTURETYPE_HALF_FLOAT, format: Constants.TEXTUREFORMAT_RGBA,
    creationFlags: Constants.TEXTURE_CREATIONFLAG_STORAGE, generateDepthBuffer: false, generateMipMaps: false,
  })
  const inputs = ['lit','past','depthMap','emission','surfaceMeta']
  const maps = {}
  let gale = 0
  function put(name, rgba) {
    const history = name === 'past', depth = name === 'depthMap'
    const width = history ? W : w, height = history ? H : h
    const values = new Float32Array(width * height * 4)
    for (let i = 0; i < width * height; i++)
      values.set(typeof rgba === 'function' ? rgba(i) : rgba, i * 4)
    const data = depth ? values : new Uint16Array(new Float16Array(values).buffer)
    if (maps[name]) return maps[name].update(data)
    const texture = maps[name] = RawTexture.CreateRGBATexture(data, width, height, scene, false, false,
      history ? Constants.TEXTURE_BILINEAR_SAMPLINGMODE : Constants.TEXTURE_NEAREST_SAMPLINGMODE,
      depth ? Constants.TEXTURETYPE_FLOAT : Constants.TEXTURETYPE_HALF_FLOAT)
    texture.wrapU = texture.wrapV = Constants.TEXTURE_CLAMP_ADDRESSMODE
  }
  const ink = [.125,.375,.625,1], stale = [1,0,1,10]
  for (const name of inputs) put(name, [0,0,0,0])
  const surface = (kind = 1, z = .99, mark = 0) => {
    put('depthMap', [z,0,0,1])
    put('surfaceMeta', [0,0,0,kind/255])
    put('emission', [0,0,0,mark])
  }
  // A grey checker keeps the matched previous sample inside the current
  // variance interval. Check the two reconstruction widths analytically on
  // interior pixels where both phases see the full neighbourhood.
  function target(x, y, jx, jy, trust) {
    const ax=(x+.5)*w/W, ay=(y+.5)*h/H
    const X=Math.floor(ax), Y=Math.floor(ay)
    let sum=0, focus=0, weight=0, support=0, close=0
    for(let j=Y-1;j<=Y+1;j++)for(let i=X-1;i<=X+1;i++){
      const c=(i+j)%2 ? .625 : .25, packed=c/(1+c)
      const k=Math.exp(-2.4*((i+.5-jx-ax)**2+(j+.5-jy-ay)**2))
      sum+=k*packed;weight+=k;focus+=k*k*packed;support+=k*k
      close=Math.max(close,k)
    }
    const sharp=trust===1||trust===3, hold=trust>=3?6:9
    const now=sharp ? .13*sum/weight+.87*focus/support : sum/weight
    const k=sharp ? close**2 : close
    const result=trust===0 ? now : (hold*.375/1.375+now*k)/(hold+k)
    return result/(1-result)
  }
  // The film compresses HDR before clipping. On the first lit frame
  // black is clamped within .0018 of the new luma, then blended with
  // at most 1.8 frames of inertia. Work out the actual lamp response
  // rather than treating accepted and rejected history as identical.
  function lamp(x, y, jx, jy, channel) {
    const u=(x+.5)*w/W+jx, v=(y+.5)*h/H+jy
    const k=Math.exp(-2.4*((u-Math.floor(u)-.5)**2+(v-Math.floor(v)-.5)**2))
    const a=(1.8-1.5)/(5-1.5), stable=a*a*(3-2*a)
    const near=k*(1+(k-1)*stable)
    const luma=(2+2*1+.25)/12
    const fraction=1-(.0018/luma)*1.8/(1.8+near)
    const response=fraction/(3-2*fraction)
    if (response<.985) throw Error('Excessive attenuation of a new light')
    return [2,1,.25][channel]*response
  }
  let runs = 0
  const lit = { width: w, height: h, texture: maps.lit.getInternalTexture() }
  const previous = { texture: maps.past.getInternalTexture() }
  async function check(label, age, tag, expected = ink) {
    for (const {jx,jy} of phases) {
      engine.beginFrame()
      temporal.run({
        lit, previous, output: destination, observer, siteBefore: back, shipBefore: back,
        depth: maps.depthMap.getInternalTexture(), meta: maps.surfaceMeta.getInternalTexture(),
        emission: maps.emission.getInternalTexture(),
        near: .1, far: 52000, lens: [1, 1, -2*jx/w, -2*jy/h], jitter: [jx,jy],
        age, moving: true, gale, cabin: 0, bodies: 0,
      })
      engine.endFrame()
      const output = await read(destination.texture)
      for (let i = 0; i < output.length; i++) {
        const channel = i%4
        const x = Math.floor(i/4)%W, y = Math.floor(i/4/W)
        if(typeof expected==='number' && (x<3||y<3||x>=W-3||y>=H-3)) continue
        const value = channel===3 ? tag :
          typeof expected==='number' ? target(x,y,jx,jy,expected) :
          typeof expected==='function' ? expected(x,y,jx,jy,channel) : expected[channel]
        const tolerance = channel === 3 ? .025 : .003
        if (Math.abs(output[i] - value) <= tolerance) continue
        throw Error(
          label+' sample '+runs+' channel '+i+' got '+output[i]+' expected '+value)
      }
      runs++
    }
  }
  surface()
  put('lit', ink)
  put('past', stale)
  await check('first frame', 0, 10)
  put('past', [1,0,1,120])
  await check('newly exposed ground', 24, 10)
  surface(3)
  put('past', [1,0,1,120])
  await check('flat plant has no rear support', 24, 10)
  put('past', [NaN,Infinity,1,10])
  await check('invalid history', 24, 10)
  put('lit', i => i===88 ? [NaN,0,0,1] : ink)
  put('depthMap', i => i===88 ? [.2,0,0,1] : [.99,0,0,1])
  await check('isolated invalid sample cannot claim the front', 0, 10)
  put('lit', [Infinity,NaN,0,1])
  await check('invalid footprint', 24, 0, [0,0,0])
  put('lit', ink)
  put('depthMap', i => i===88 ? [NaN,0,0,1] : [.99,0,0,1])
  await check('one invalid depth cannot hide the other samples', 0, 10)
  put('depthMap', [Infinity,0,0,1])
  await check('invalid depths cannot seed history', 24, 0, [0,0,0])
  put('past', stale)
  surface(9)
  await check('cockpit over terrain', 24, -10)
  surface(1, 1 - 2 ** -24, -2000)
  await check('distant ridge', 24, 32000)
  surface(9, 1)
  await check('clear sky with stale hull id', 24, 0)
  surface()
  put('lit', i => {
    const c=(i%w+Math.floor(i/w))%2 ? .625 : .25
    return [c,c,c,1]
  })
  put('past', [.375,.375,.375,10])
  await check('no prior sample', 0, 10, 0)
  await check('matched ground uses narrow support', 24, 10, 1)
  surface(5)
  await check('water retains the broader filter', 24, 10, 2)
  // Same depth, pose and six-frame history on both passes. A still
  // blade can use finer support, a moving one needs its broad footprint.
  surface(3)
  await check('calm grass retains the matched edge', 24, 10, 3)
  gale = 14
  await check('storm grass uses broad support', 24, 10, 4)
  gale = 0
  // A newly lit signal may not be averaged into the unlit background.
  surface()
  put('lit', [2,1,.25,1])
  put('past', [0,0,0,10])
  await check('lamp on', 24, 10, lamp)
  temporal.dispose()
  destination.dispose()
  for (const map of Object.values(maps)) map.dispose()
  return { runs }
}

if (process.argv.includes('--gpu')) test('the production resolve rejects contaminated and disoccluded samples at every phase', async () => {
  assert.deepEqual(await withGPU(checkProgram, phases), { runs: 544 })
})
