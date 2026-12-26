import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Scene } from '@babylonjs/core/scene.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture.js'
import { bladeBytes, span, thinning } from './pasture.ts'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/\.(ts|json)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
})
const { lawn } = await import('./lawn.ts')
const { crownColumn, lawned } = await import('../land/stands.ts')
const { grown, natives } = await import('./natives.ts')
hooks.deregister()

test('every shared canopy species selects a crown, never the wide grass bank sentinel', () => {
  for (let id = 0; id < grown; id++) assert.equal(crownColumn(id), id)
  for (let id = grown; id < natives.length; id++) {
    const column = crownColumn(id)
    if (natives[id].tree) assert.ok(column >= 0 && column < 4)
    else assert.equal(column, 5)
  }
})

test('lawn and litter use the drawn tile in site coordinates in both renderers', (t) => {
  const requests = []
  let worker
  let stopped = false
  globalThis.Worker = class {
    postMessage(task) {
      worker = this
      requests.push(task)
    }
    terminate() {
      stopped = true
    }
  }
  t.after(() => {
    delete globalThis.Worker
  })
  const engine = new NullEngine()
  engine.updateTextureData = () => {}
  const scene = new Scene(engine)
  const root = new TransformNode('Basin', scene)
  const texture = () => RawTexture.CreateRGBATexture(new Uint8Array(4), 1, 1, scene, false)
  const cover = texture(),
    terrain = texture()
  const data = {
    theme: 'alpine',
    seed: 7,
    port: true,
    axis: new Float64Array([-4096, 4096]),
    vertices: new Float32Array(16),
  }
  const common = { defines: [], uniforms: [], samplers: [] }
  try {
    for (const traced of [false, true]) {
      const grass = lawn(root, data, new Float32Array(16), common, cover, 128, terrain, traced)
      for (const mat of grass.materials) {
        assert.ok(mat.options.samplers.includes('terrain'))
        assert.ok(mat.getActiveTextures().includes(terrain))
        const { vertexSource, fragmentSource } = mat.shaderPath
        assert.match(vertexSource, /rooted\(point,point\+site\)/)
        assert.match(vertexSource, /drawnGround\(p.xz,p.y\)/)
        assert.equal(fragmentSource.includes('lumenSurface('), traced)
        assert.equal(fragmentSource.includes('gl_FragColor=grassLight('), !traced)
        if (!traced) assert.doesNotMatch(fragmentSource, /prevailing\.z/)
      }
      if (!traced) {
        // No sowing on the apron or in orbit. Start again beyond the port.
        grass.update(0, 1, 0)
        grass.update(-2600, 3100, 0)
        assert.equal(grass.stats.plots, 0)
        assert.equal(grass.chartAt.z, 0)
        assert.equal(requests.length, 0)
        grass.drawn.height = () => 875
        grass.update(-2600, 876, 0)
        const first = requests.find((task) => task.sow)
        assert.equal(first.sow.ground[0], 875)
        assert.equal(grass.chartAt.z, 1)
        const { id, level, i, j } = first.sow
        const plot = {
          id,
          level,
          count: 1,
          blades: new ArrayBuffer(bladeBytes),
          ranks: new Uint32Array(33).fill(1),
        }
        worker.onmessage({ data: { plot, ms: 1 } })
        const mesh = scene.getMeshByName('Lawn plot')
        grass.update((i + 0.5) * span, 876, (j + 2.5) * span + thinning.reach)
        assert.ok(!mesh.isEnabled() && !mesh.isDisposed())
        grass.update(-2600, 876, 0)
        assert.ok(mesh.isEnabled())
      }
      grass.dispose()
      if (!traced) assert.ok(stopped)
    }
  } finally {
    scene.dispose()
    engine.dispose()
  }
})

test('forward ground charts require thawed land and room for all three sampler budgets', (t) => {
  globalThis.location = { search: '' }
  globalThis.Worker = class {}
  t.after(() => {
    delete globalThis.location
    delete globalThis.Worker
  })
  const caps = {
    textureFloat: true,
    maxTexturesImageUnits: 14,
    maxVertexTextureImageUnits: 7,
    maxCombinedTexturesImageUnits: 16,
  }
  const scene = { getEngine: () => ({ version: 2, getCaps: () => caps }) }
  // Four numbers for a place. The third is its warmth.
  const warm = new Float32Array([0, 0, 290, 0]), frozen = new Float32Array([0, 0, 230, 0])
  // Ground now samples the chart on dry sites too. Local cover, not a
  // world name, tells the worker where vegetation can take root.
  assert.ok(lawned(scene, warm))
  assert.ok(!lawned(scene, frozen))
  assert.ok(lawned(scene, new Float32Array([...frozen, ...warm])))
  for (const search of ['?lawn=old', '?shared']) {
    globalThis.location.search = search
    assert.ok(!lawned(scene, warm))
  }
  globalThis.location.search = ''
  for (const field of ['maxVertexTextureImageUnits', 'maxTexturesImageUnits', 'maxCombinedTexturesImageUnits']) {
    caps[field]--
    assert.ok(!lawned(scene, warm), field)
    caps[field]++
  }
  caps.textureFloat = false
  assert.ok(!lawned(scene, warm))
})
