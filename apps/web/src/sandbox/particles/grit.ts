import { Buffer } from '@babylonjs/core/Buffers/buffer'
import { Constants } from '@babylonjs/core/Engines/constants'
import { overlay } from '../renderer/overlay'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import { Vector2, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { pipelineOf } from '../light/pipeline'
import { readyAsCopies } from '../view/rehearse'
import type { Airflow } from './airflow'
import { grit } from './parcels.wgsl'

// Small hard things in flight: gravel, drops, ice chips, sparks and splinters.
// Each has a weight and a drag, falls, bounces, and is drawn as far as it
// moves during one exposure.

export type Grain = {
  x: number; y: number; z: number
  vx: number; vy: number; vz: number
  age: number
  life: number
  size: number
  /** Share of the speed difference to the air lost per second. */
  drag: number
  tone: readonly [number, number, number]
  /** Temperature of a glowing grain, 0 for a cold one. */
  hot_k: number
  floor: number
  /** Share of the speed kept in a bounce. 0 ends on contact. */
  bounce: number
}
export const grainLimit = 900
const stride = 12

export function createGrit(scene: Scene) {
  const pipeline = pipelineOf(scene)
  const material = overlay('Flying grit', scene, grit, {
    attributes: ['position', 'place', 'motion', 'tone'],
    uniforms: ['view', 'projection', 'pixel', 'sunLight', 'skyLight'],
  }, Constants.ALPHA_PREMULTIPLIED)
  const mesh = new Mesh('Flying grit', scene)
  mesh.setVerticesData('position', new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]))
  mesh.setIndices([0, 1, 2, 0, 2, 3])
  const data = new Float32Array(grainLimit * stride)
  const buffer = new Buffer(scene.getEngine(), data, true, stride, false, true)
  mesh.setVerticesBuffer(buffer.createVertexBuffer('place', 0, 4))
  mesh.setVerticesBuffer(buffer.createVertexBuffer('motion', 4, 4))
  mesh.setVerticesBuffer(buffer.createVertexBuffer('tone', 8, 4))
  mesh.material = material
  mesh.isPickable = false
  // After every shadow, halo and pane that lies in it.
  mesh.alphaIndex = Infinity
  mesh.alwaysSelectAsActiveMesh = true
  mesh.setEnabled(false)
  // A nonzero forcedInstanceCount selects the thin-instance program even
  // though the drops have their own buffers instead of instance matrices.
  scene.onBeforeRenderObservable.addOnce(() => {
    if (!mesh.isDisposed() && mesh.material === material) readyAsCopies(mesh)
  })
  const live: Grain[] = [], pixel = new Vector2(), sky = new Vector3()
  let next = 0, turn = 0
  return {
    live,
    add(g: Grain) {
      if (live.length < grainLimit) live.push(g)
      else live[next++ % grainLimit] = g
    },
    clear: () => void (live.length = 0),
    hide: () => mesh.setEnabled(false),
    step(dt: number, air: Airflow, gravity = 9.81) {
      const [ox, oy, oz] = air.origin
      turn++
      for (let i = live.length - 1; i >= 0; i--) {
        const g = live[i]
        g.age += dt
        if (g.age >= g.life) {
          live[i] = live[live.length - 1]
          live.pop()
          continue
        }
        if (g.drag > 0 && !air.thin && (i + turn) % 4 === 0) {
          const [x, y, z] = air.at([g.x - ox, g.y - oy, g.z - oz])
          const k = 1 - Math.exp(-4 * dt * g.drag)
          g.vx += (x - g.vx) * k
          g.vy += (y - g.vy) * k
          g.vz += (z - g.vz) * k
        }
        g.vy -= gravity * dt
        g.x += g.vx * dt
        g.y += g.vy * dt
        g.z += g.vz * dt
        if (g.hot_k > 0) g.hot_k = Math.max(1, g.hot_k * Math.exp(-dt * 0.5))
        if (g.y < g.floor && g.vy < 0) {
          if (g.bounce <= 0) g.life = g.age
          else {
            g.y = g.floor
            g.vy *= -g.bounce
            g.vx *= 0.6
            g.vz *= 0.6
          }
        }
      }
    },
    /** `drift` is the velocity of the lens over the ground. */
    draw(air: Airflow, drift: readonly number[]) {
      const camera = scene.activeCamera
      mesh.setEnabled(live.length > 0 && !!camera)
      if (!live.length || !camera) return
      const [ox, oy, oz] = air.origin, exposure = 1 / 90
      live.forEach((g, i) => {
        const t = g.age / g.life
        data.set([
          g.x - ox, g.y - oy, g.z - oz, g.size,
          (g.vx - drift[0]) * exposure, (g.vy - drift[1]) * exposure, (g.vz - drift[2]) * exposure, Math.min(1, 4 * (1 - t)),
          ...g.tone, g.hot_k,
        ], i * stride)
      })
      buffer.updateDirectly(data, 0, live.length)
      mesh.forcedInstanceCount = live.length
      const c = scene.fogColor
      pixel.set((2 * camera.getProjectionMatrix().m[5] ** -1) / 604, 0)
      material.setVector2('pixel', pixel)
      if (pipeline) material.setColor3('sunLight', pipeline.frame.sun)
      material.setVector3('skyLight', sky.set(c.r ** 2.2 * 0.6, c.g ** 2.2 * 0.6, c.b ** 2.2 * 0.6))
    },
    dispose() {
      mesh.dispose()
      buffer.dispose()
      material.dispose()
    },
  }
}
