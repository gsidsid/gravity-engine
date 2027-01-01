import assert from 'node:assert/strict'
import test from 'node:test'
import { registerHooks } from 'node:module'
import { Matrix } from '@babylonjs/core/Maths/math.vector.js'
import { partsOf } from '../src/sandbox/simulation/airframe.ts'
import { pressureBody, defaultHull, mix } from '../src/sandbox/vessel/shape.ts'
import { glassContact, windscreen, brow, mullion } from '../src/sandbox/vessel/windscreen.ts'
import { glassChips } from '../src/sandbox/cockpit/chips.ts'
import { withGPU } from './gpu-fixture.mjs'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/\.(ts|js|json)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
})
const { createWreckage } = await import('../src/sandbox/particles/wreckage.ts')
const { createFolds } = await import('../src/sandbox/vessel/folds.ts')
const { pressure } = await import('../src/sandbox/vessel/skin.ts')
const { createScars } = await import('../src/sandbox/vessel/scars.ts')
hooks.deregister()

const mark = (part, speed_m_s = 8) =>
  ({ part, at_m: [part, 0, -7], way: [0, -1, 0], size_m: .9, speed_m_s })
const air = { restored: false, ended: false, velocity_m_s: [317, 0, 0] }

function strike() {
  const sparks = [], smoke = []
  const ship = { computeWorldMatrix: () => Matrix.Identity() }
  const fx = createWreckage({
    sparks: (point, speed, n, options) => sparks.push({ point, speed, n, ...options }),
    smoke: point => smoke.push(point),
  }, ship)
  return { fx, sparks, smoke }
}

test('a glancing hit inherits the hull velocity without a fireball or replayed effects', () => {
  const { fx, sparks, smoke } = strike()
  fx.update(1 / 60, [], 317, undefined, air)
  const hits = [mark(1)]
  const carrier = () => ({ computeWorldMatrix: () => Matrix.Translation(3, 1, 0) })
  fx.update(1 / 60, hits, 317, carrier, air)
  assert.deepEqual(sparks.map(s => s.point), [[4, 1, -7]])
  assert.equal(sparks[0].hot_k, 0)
  assert.ok(sparks[0].n < 5)
  assert.equal(sparks[0].speed[0], 317)
  for (let i = 0; i < 120; i++) fx.update(.1, structuredClone(hits), 317, carrier, air)
  assert.equal(smoke.length, 0)
  assert.equal(sparks.length, 1)
  hits.push(mark(2))
  fx.update(.1, hits, 317, carrier, air)
  assert.deepEqual(sparks.map(s => s.point), [[4, 1, -7], [5, 1, -7]])
  fx.restart()
  fx.update(.1, hits, 317, carrier, air)
  fx.update(.1, [mark(5, 200)], 317, carrier, { ...air, restored: true, ended: true })
  fx.update(.1, [mark(5, 200)], 317, carrier, { ...air, ended: true })
  assert.equal(sparks.length, 2)
  assert.equal(smoke.length, 0)
})

test('a rolling eight-hit history and all released fragments share a bounded burst', () => {
  const { fx, sparks, smoke } = strike()
  const prior = Array.from({ length: 8 }, (_, i) => mark(i))
  fx.update(.1, prior, 240)
  const hits = prior.slice(1).concat(mark(8, 230))
  for (let i = 0; i < 24; i++) fx.shed([0, 0, i], [0, 0, 1], 2)
  fx.update(.02, hits, 240, undefined, air)
  assert.ok(sparks.length)
  assert.ok(sparks.filter(p => p.hot_k > 0).every(p => p.point[0] === 8))
  assert.ok(sparks.reduce((n, p) => n + p.n, 0) <= 42)
  assert.equal(smoke.length, 0)
  sparks.length = 0
  fx.update(.1, hits, 240, undefined, air)
  assert.equal(sparks.length, 0)
  fx.update(.1, [mark(11, 240)], 240, () => undefined, { ...air, ended: true })
  assert.equal(sparks.length, 0)
  assert.equal(smoke.length, 0)
})

test('a terminal strike can eject hot debris, with transient smoke only in air', () => {
  for (const density_kg_m3 of [0, 1]) {
    const { fx, sparks, smoke } = strike()
    const context = { restored: false, ended: true, density_kg_m3 }
    fx.update(.03, [], 0)
    fx.update(.03, [mark(3, 55)], 0, undefined, context)
    assert.ok(sparks.some(s => s.hot_k > 1400))
    for (let i = 0; i < 125; i++) fx.update(.1, [mark(3, 55)], 0, undefined, context)
    assert.equal(smoke.length > 0, density_kg_m3 > 0)
    const settled = smoke.length
    for (let i = 0; i < 90; i++) fx.update(.1, [mark(3, 55)], 0, undefined, context)
    assert.equal(smoke.length, settled)
  }
})

test('only damaged parts occupy the scar field and a reset clears the contact count', () => {
  const uniforms = {}, arrays = []
  const scars = createScars({
    setFloat(name, value) { uniforms[name] = value; return this },
    setArray4(name, value) { uniforms[name] = [...value]; arrays.push(name); return this },
  })
  const parts = partsOf().map(() => ({ damage: 0, soot: 0, from: [0, 0, 0] }))
  const wing = partsOf().findIndex(p => p.lifting), flap = partsOf().findIndex(p => p.hinge)
  const wounds = { hardware: { parts, marks: [mark(wing)] } }
  parts[wing].soot = .4
  parts[flap].damage = .8
  parts[wing].from = [0, 2, 0]
  scars.update(wounds)
  assert.equal(uniforms.scarCount, 2)
  assert.equal(uniforms.scarHits, 1)
  assert.deepEqual(uniforms.scarFrom.slice(0, 8), [0, 1, 0, 0, 0, 0, 0, flap+1])
  assert.equal(uniforms.scarLow[7], .8)
  assert.equal(uniforms.scarHigh[3], .4)
  assert.deepEqual(uniforms.scarWay.slice(0, 3), [0, -1, 0])
  arrays.length = 0
  scars.update(structuredClone(wounds))
  assert.deepEqual(arrays, [])
  scars.update()
  assert.equal(uniforms.scarCount, 0)
  assert.equal(uniforms.scarHits, 0)
})

test('only upper glass strikes reach the corresponding cockpit pane, including a refitted hull', () => {
  function markAt(a, u, side = 1, shape = defaultHull, depth = -.034) {
    const at = pressure(pressureBody(shape), side)
    const x = mix(windscreen(a), brow(a), u)
    const way = [0, -Math.cos(a), -side * Math.sin(a)]
    return { part: 6, at_m: at(x, a, depth), way, size_m: .62 }
  }
  const forward = markAt(.26, .61), port = markAt(.26, .61, -1)
  assert.equal(glassContact(forward).pane, 0)
  assert.ok(glassContact(forward).x > .5 && glassContact(port).x < .5)
  assert.equal(glassContact(port).x + glassContact(forward).x, 1)
  const shape = { ...defaultHull, crown: .73 }
  for (const side of [-1, 1]) {
    const hit = markAt(1.06, .18, side, shape)
    assert.equal(glassContact(hit, shape).pane, side)
    assert.equal(glassContact(hit), undefined)
  }
  for (const frame of [markAt(.01,.5), markAt(.55,.31), markAt(1.19,.41), markAt(.3,.98),
                       markAt(.26, mullion(.26) + .02), markAt(.26,.61,1,defaultHull,-.55),
                       { ...forward, way:[0,1,0] }, mark(11)]) assert.equal(glassContact(frame), undefined)
  const rings = partsOf()[6].points_m
  assert.deepEqual(new Set(rings.map(at_m => glassContact({ ...forward, at_m })?.pane)), new Set([0,-1,1,undefined]))
})

test('the same direct glass hits weather both views and reset on repair without replay', () => {
  const arrays=[], uniforms={}
  const sink = {
    setFloat(name, value) { uniforms[name] = value; return this },
    setArray4(name, raw) { arrays.push(name); uniforms[name] = [...raw]; return this },
  }
  const update = glassChips(sink), scars = createScars(sink)
  const direct = partsOf()[6].points_m.map(at_m => ({...mark(6), at_m})).find(m => glassContact(m)?.pane === 0)
  const sample = { setup: {}, hardware: { marks: [mark(0), direct], parts: partsOf().map(()=>({})) } }
  update(sample)
  scars.update(sample)
  assert.equal(uniforms.chipCount, 1)
  assert.ok(uniforms.scarMark[3] > 0 && uniforms.scarMark[7] < 0)
  const { x, y, pane, size } = glassContact(direct)
  assert.deepEqual(uniforms.chips.slice(0,4), [x,y,pane,size])
  arrays.length = 0
  update(structuredClone(sample))
  assert.deepEqual(arrays, [])
  sample.hardware.parts[6].away = 1
  update(sample)
  assert.equal(uniforms.chipCount, 0)
  delete sample.hardware.parts[6].away
  update(sample)
  assert.equal(uniforms.chipCount, 1)
  update()
  assert.equal(uniforms.chipCount, 0)
})

test('a detached wing retains its bend without following changes to the intact wing lift', () => {
  const folds = createFolds({ setArray4() {} })
  const shapes = partsOf()
  folds.place(shapes)
  const port = shapes.findIndex(p => p.lifting)
  const parts = shapes.map(() => ({}))
  parts[port] = { bend: [0,.21,0], away: 1 }
  for (const load of [.08, -.06, 0]) {
    folds.update(parts, load)
    assert.equal(folds.turnOf(port).angle, .21)
    assert.equal(folds.turnOf(port + 1).angle, Math.abs(load))
  }
  folds.update(undefined, .08)
  assert.equal(folds.turnOf(port).angle, .08)
})

if (process.argv.includes('--gpu'))
  test('hull damage stays local, respects the struck face and powers down only the detached mesh', async () => {
    const result = await withGPU(async () => {
      const { scene, engine, Vector3, read } = window.fixture
      const { stage } = await import('/tests/gpu-flight-overlay.mjs')
      const { finish, flightPaint } = await import('/src/sandbox/vessel/finish.ts')
      const { Shell } = await import('/src/sandbox/vessel/geometry.ts')
      const { uploadPlate } = await import('/src/sandbox/vessel/upload.ts')
      const { createScars } = await import('/src/sandbox/vessel/scars.ts')
      const { partsOf } = await import('/src/sandbox/simulation/airframe.ts')
      const { looseFrames, hinges, registerReveal, setReveal } = await import('/src/sandbox/vessel/reveal.ts')
      const { surfaceTarget } = await import('/src/gpu/surfaces.ts')
      const { root, finish: dispose } = stage(window.fixture)
      const eye = scene.activeCamera
      eye.position.set(0, 0, 7)
      eye.fov = 2 * Math.atan(.5)
      eye.setTarget(Vector3.Zero())
      scene.setTransformMatrix(eye.getViewMatrix(), eye.getProjectionMatrix())
      const coat = finish(scene)
      coat.update(1, .9, .85)
      registerReveal(root, coat.material)
      const scars = createScars(coat.material)
      const panel = new Shell()
      panel.box(flightPaint.ice, [0, 0, 0], [6.8, 6.8, .04])
      panel.box(flightPaint.lamp, [0, 2.4, .1], [6, .06, .08])
      const hull = uploadPlate(panel, 'separating panel', root, scene, coat.material)
      const width = 128
      const target = engine.createMultipleRenderTarget({ width, height: width }, {
        textureCount: 4, types: [2, 0, 0, 0], formats: [5, 5, 5, 5], samplingModes: [1, 1, 1, 1],
        generateDepthBuffer: true, generateMipMaps: false,
      }, true)
      hull.computeWorldMatrix(true)
      const part = hull.subMeshes[0]
      coat.material.isReadyForSubMesh(hull, part, false)
      await part.effect.whenCompiledAsync()
      const masks = surfaceTarget(engine, target)
      async function shot(hardware) {
        scars.update({ hardware })
        scene.incrementRenderId()
        scene.resetCachedMaterial()
        engine.beginFrame()
        engine.bindFramebuffer(target)
        engine.clearAttachments({ r: 0, g: 0, b: 0, a: 0 }, masks.all, true, true)
        hull.render(part, false)
        engine.unBindFramebuffer(target)
        engine.endFrame()
        const [glow, normals, base, surface] = await Promise.all(target.textures.slice(0,4).map(t => read(t)))
        let emission = 0, covered = 0, left = 0, right = 0, owner = 0
        for (let k = 0; k < surface.length; k += 4) {
          if (surface[k + 3]) {
            covered++
            owner = surface[k + 3] >> 3
          }
          emission += glow[k]
          const x = k / 4 % width, y = Math.floor(k / 4 / width)
          if (Math.abs(y-64) <= 12) {
            if (Math.abs(x-24) <= 8) left += base[k]
            if (Math.abs(x-86) <= 8) right += base[k]
          }
        }
        return { emission, covered, owner, left, right, normals }
      }
      const parts = partsOf().map(() => ({ damage: 0, soot: 0, from: [0,0,1] }))
      const pristine = await shot({ parts })
      const hit = { part: 3, at_m: [1, 0, .02], way: [0,0,-1], size_m: 1 }
      const dent = await shot({ parts, marks: [hit] })
      const back = await shot({ parts, marks: [{ ...hit, way: [0,0,1] }] })
      parts[3].damage = .18
      const chipped = await shot({ parts })
      parts[3].soot = .72
      const dark = await shot({ parts })
      hinges.set(hull, parts.length)
      const other = await shot({ parts })
      hinges.delete(hull)
      setReveal(root, 0)
      const hidden = await shot()
      looseFrames.set(root, 4)
      const severed = await shot()
      looseFrames.delete(root)
      setReveal(root, 1)
      const clean = await shot()
      const rows = { pristine, dent, back, chipped, dark, other, hidden, severed, clean }
      const changed = (row) => row.normals.reduce((n, v, i) => n + Number(v !== pristine.normals[i]), 0)
      const normals = [changed(dent), changed(back)]
      for (const row of Object.values(rows)) delete row.normals
      target.dispose()
      coat.dispose()
      dispose()
      return { ...rows, normals }
    })
    const { pristine, dent, back, chipped, dark, other, hidden, severed, clean, normals } = result
    const why = JSON.stringify(result)
    assert.ok(pristine.emission > 1 && pristine.covered > 10000 && pristine.owner === 1, why)
    assert.deepEqual(back, pristine)
    assert.deepEqual(other, pristine)
    assert.ok(normals[0] > 60 && normals[1] === 0, why)
    assert.ok(dent.right < pristine.right && dent.left === pristine.left, why)
    // The lamps stay on. Darkened alloy reflects slightly less of
    // their light, while a mechanical contact emits none of its own.
    assert.ok(dent.emission <= pristine.emission && dent.emission > .98 * pristine.emission, why)
    assert.ok(chipped.right < pristine.right && dark.right < .8 * chipped.right && dark.left === pristine.left, why)
    assert.equal(hidden.covered, 0)
    assert.equal(severed.covered, pristine.covered)
    assert.equal(severed.emission, 0)
    assert.equal(severed.owner, 4)
    assert.deepEqual(clean, pristine)
  })

if (process.argv.includes('--gpu'))
  test('a released powered engine keeps its own drive, valve, lighting and temporal frame until cutoff', async (t) => {
    const p = await withGPU(async () => (await import('/tests/gpu-debris-browser.mjs')).separation(window.fixture))
    const why = JSON.stringify(p)
    t.diagnostic(JSON.stringify({lift:p.lift,lens:p.liftLens,liner:p.external,drive:p.drive,parent:p.parent,puff:p.puff,venting:p.venting,spent:p.spent}))
    assert.equal(p.outlets,2,why)
    assert.equal(p.lamps,2,why)
    assert.ok(p.same && p.frame>1 && p.frame<31 && Math.abs(p.height+1.5)<.001,why)
    assert.ok(p.assembly.some(name=>name.includes('attitude jets') && name.includes('released')),why)
    assert.ok(p.external.light>1 && p.external.covered>100,why)
    assert.deepEqual(p.inside,p.external)
    assert.deepEqual(p.cool,{light:0,covered:p.external.covered})
    assert.deepEqual(p.shipPower,[1,0,0])
    assert.deepEqual(p.releasePower,[0,1,0])
    assert.ok(p.parent[0]>0 && p.drive[0]>0 && p.puff>0,why)
    assert.ok(Math.abs(p.parent[1]-p.drive[1])>.8,why)
    assert.deepEqual(p.venting,[false,true,1])
    assert.deepEqual(p.spent,[true,true,0,0])
    assert.equal(p.gone,true)
    assert.ok(p.liftLens.ports>0 && p.lift[0]>0 && p.lift[1]<.1 && p.lift[2]>.9,why)
    assert.ok(Math.abs(p.liftLens.at[0]+3.2)<.001 && p.liftLens.at[2]>1,why)
    assert.ok(p.liftLens.tip[0]<p.liftLens.at[0] && p.liftLens.tip[1]<p.liftLens.at[1],why)
    assert.deepEqual(p.shut,[true,0])
  })
