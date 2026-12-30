import { registerHooks } from 'node:module'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import '@babylonjs/core/Meshes/thinInstanceMesh.js'
import { Scene } from '@babylonjs/core/scene.js'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (name.endsWith('.json')) return { ...next(name, context), importAttributes: { type: 'json' } }
      if (/^\.\.?\//.test(name) && !/[.](ts|json|js)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
})
const { TerminalMaterial, shellLayout, shellProgram } =
  await import('../src/sandbox/port/exterior/material.ts')
hooks.deregister()
export { shellLayout, shellProgram }

// Exercise real Babylon per-pass draw wrappers. Record the parameter writes
// at the effect boundary. gpu-terminal.test.mjs renders their actual pixels.
export function terminal(t, {inspection=false}={}) {
  const engine = new NullEngine(),
    scene = new Scene(engine)
  Object.defineProperty(engine, 'emptyTexture3D', { value: {} })
  Object.defineProperty(engine, 'emptyCubeTexture', { value: {} })
  t.after(() => {
    scene.dispose()
    engine.dispose()
  })
  const camera = (scene.activeCamera = new FreeCamera('flight', new Vector3(3, 1, -3), scene))
  camera.setTarget(Vector3.Zero())
  engine.currentRenderPassId = camera.renderPassId
  scene.setTransformMatrix(camera.getViewMatrix(), camera.getProjectionMatrix())
  const programs = [],
    calls = [],
    cache = new Map()
  t.mock.method(engine, 'createEffect', (_, spec) => {
    programs.push(spec)
    const key = spec.defines
    let effect = cache.get(key)
    if (!effect || effect.isDisposed) {
      effect = {
        defines: key,
        ready: true,
        isReady() {
          return this.ready
        },
        getEngine: () => engine,
        references: 0,
        dispose() {
          if (!--this.references) this.isDisposed = true
        },
      }
      for (const setter of [
        'setMatrix',
        'setFloat',
        'setVector3',
        'setColor3',
        'setFloat2',
        'setFloat3',
        'setFloat4',
        'setTexture',
        '_bindTexture',
      ]) {
        effect[setter] = (name, ...values) => calls.push({ effect, name, values })
      }
      cache.set(key, effect)
    }
    effect.references++
    return effect
  })
  const field = { time: 25, climate: 1 }
  const frame = { sunward: new Vector3(0, 1, 0), weather: { time: 20, wet: 0.33, rain: 0.46 } }
  const view = { portShare: 0.7, frame }
  const sheets = {
    map: {
      ready: true,
      isReady() {
        return this.ready
      },
    },
    grain: {},
    finish: {},
    scale: [12, 16],
    ink: { map: {}, small: {}, grid: [1, 2, 3, 4], place: [5, 6, 7, 8] },
  }
  const material = new TerminalMaterial(scene, field, inspection?undefined:view, sheets)
  function wall() {
    const mesh = new Mesh('building', scene)
    mesh.material = material
    mesh.setVerticesData('position', [-1, -1, 0, 1, -1, 0, 0, 1, 0])
    mesh.setVerticesData('uv', [0, 0, 0.1, 0.1, 0, 0.1])
    mesh.setIndices([0, 1, 2])
    const instance = () =>
      mesh.thinInstanceSetBuffer('matrix', Float32Array.from(Matrix.Identity().m), 16)
    instance()
    const part = mesh.subMeshes[0]
    const check = (copies = true) => material.isReadyForSubMesh(mesh, part, copies)
    const bind = (world = mesh.getWorldMatrix()) => {
      calls.length = 0
      material.bindForSubMesh(world, mesh, part)
      return new Map(calls.map(({ name, values }) => [name, values]))
    }
    return { mesh, part, check, instance, bind }
  }
  return { scene, engine, camera, material, field, view, sheets, wall, programs, calls, ...wall() }
}
