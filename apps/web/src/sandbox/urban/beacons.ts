import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { Vector4 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { PortTheme } from '../berths/reserve'
import { pipelineOf } from '../light/pipeline'
import { warmPortMaterial } from '../light/portOpening.ts'
import type { Eye } from '../metropolis/intercity'
import type { Streets } from './batches'
import type { Capital } from './chart'
import { optics } from './media/optics'
import { commissions, type Installation } from './beacons/addresses'
import { mount } from './beacons/mounts'
import { broadside } from './beacons/print'
import { lightsFragment, lightsVertex, orreryFragment } from './beacons/light'

const limit = 24
const unit = (v: number) => Math.max(0, Math.min(1, v))
type Signs = {
  begin(): void
  visit(i: number, eye: Eye): void
  draw(): void
  update(time: number, eye: Eye, sun: number): void
  dispose(): void
}

// The globe shader needs derivatives over a full fragment quad. Keep the
// sculpted lights separate so ordinary plates never evaluate their ray math.
function displays(root: TransformNode, kinetic = false) {
  const mesh = new Mesh(kinetic ? 'City • kinetic displays' : 'City • neighbourhood displays', root.getScene())
  const corners = limit * 4
  const pos = new Float32Array(corners * 3),
    axis = new Float32Array(corners * 3)
  const spec = new Float32Array(corners * 4),
    uv = new Float32Array(corners * 3)
  const idx = []
  for (let i = 0; i < corners; i += 4) {
    uv.set([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0], i * 3)
    idx.push(i, i + 1, i + 2, i, i + 2, i + 3)
  }
  mesh.setVerticesData('position', pos, true, 3)
  mesh.setVerticesData('axis', axis, true, 3)
  mesh.setVerticesData('spec', spec, true, 4)
  mesh.setVerticesData('uv', uv, false, 3)
  mesh.setIndices(idx)
  mesh.parent = root
  mesh.isPickable = false
  mesh.isVisible = false
  mesh.alwaysSelectAsActiveMesh = true
  mesh.doNotSyncBoundingInfo = true
  const previous: number[] = []
  function refresh(visible: Installation[]) {
    if (previous.length === visible.length && visible.every((r, j) => r.id === previous[j])) return
    previous.length = 0
    mesh.isVisible = visible.length > 0
    if (!visible.length) return
    let n = 0
    function plate(r: Installation, mode: number) {
      for (let j = 0; j < 4; j++) {
        pos[n * 3] = r.x
        pos[n * 3 + 1] = r.y
        pos[n * 3 + 2] = r.z
        axis[n * 3] = r.s
        axis[n * 3 + 2] = r.c
        spec[n * 4] = r.size
        spec[n * 4 + 1] = mode
        spec[n * 4 + 2] = r.campaign
        spec[n * 4 + 3] = r.phase
        n++
      }
    }
    for (const r of visible) {
      previous.push(r.id)
      plate(r, kinetic ? 3 : r.kind === 'orrery' ? 2 : r.kind === 'totem' ? 0 : 1)
    }
    mesh.updateVerticesData('position', pos)
    mesh.updateVerticesData('axis', axis)
    mesh.updateVerticesData('spec', spec)
    mesh.subMeshes[0].indexCount = visible.length * 6
  }
  return { mesh, refresh }
}

export function* beacons(
  root: TransformNode,
  streets: Streets,
  city: Capital,
  theme: PortTheme,
): Generator<void, Signs> {
  if (!city.wards.length) return { begin() {}, visit() {}, draw() {}, update() {}, dispose() {} }
  const scene = root.getScene()
  const { data, width, height } = yield* broadside(theme)
  const atlas = RawTexture.CreateRGBATexture(data, width, height, scene, true, false)
  atlas.name = 'City • boulevard editions'
  atlas.wrapU = atlas.wrapV = Texture.CLAMP_ADDRESSMODE
  atlas.anisotropicFilteringLevel = 4
  const material = optics(scene, 'City • letter lights', lightsVertex, lightsFragment, ['ink'])
  warmPortMaterial(material)
  material.setTexture('ink', atlas)
  const plates = displays(root)
  plates.mesh.material = material
  const sculpture = optics(scene, 'City • luminous orreries', lightsVertex, orreryFragment)
  const globes = displays(root, true)
  globes.mesh.material = sculpture
  const kinetic: Installation[] = []
  const pipeline = pipelineOf(scene)
  const air = new Vector4()
  // A rolling cache holds only wards in the current vicinity. Walking
  // through the whole city never expands the graphics buffers.
  const cache = new Map<number, Installation[]>()
  const seen = new Set<number>()
  const queue: { r: Installation; d2: number }[] = []
  const visible: Installation[] = []
  return {
    begin() {
      seen.clear()
      queue.length = 0
    },
    visit(i, eye) {
      if (seen.has(i)) return
      seen.add(i)
      let rows = cache.get(i)
      if (!rows) {
        rows = commissions(city, i)
        cache.set(i, rows)
      }
      for (const r of rows) {
        const dx = eye.x - r.x,
          dz = eye.z - r.z
        const d2 = dx * dx + dz * dz + (eye.y - r.y) ** 2
        if (d2 > 398 ** 2 || r.c * dz + r.s * dx < -3) continue
        if (!streets.visible(r.x, r.y, r.z, r.size * 6)) continue
        queue.push({ r, d2 })
      }
    },
    draw() {
      for (const id of cache.keys()) if (!seen.has(id)) cache.delete(id)
      if (queue.length > limit) queue.sort((a, b) => a.d2 - b.d2)
      visible.length = kinetic.length = 0
      for (const { r, d2 } of queue) {
        const amber = r.campaign === 3 || r.campaign === 4
        const frame = streets.part('display ' + r.kind + (amber ? ' copper' : ' enamel'), (g) =>
          mount(g, theme, r.kind, amber),
        )
        if (!streets.request(frame, Math.sqrt(d2))) continue
        streets.stand(frame, r.x, r.y, r.z, r.c, r.s, r.size, r.size, r.size)
        visible.push(r)
        if (r.kind === 'orrery') kinetic.push(r)
        if (visible.length === limit) break
      }
      plates.refresh(visible)
      globes.refresh(kinetic)
    },
    update(time, eye, sun) {
      if (!plates.mesh.isVisible) return
      const night = unit((0.19 - sun) / 0.27)
      const haze = pipeline?.frame.haze
      let extinction = scene.fogMode ? scene.fogDensity : 0
      if (haze && haze[0]) {
        const km = Math.max(0.05, haze[2])
        extinction = 0.001 * (0.072 + 0.09 * haze[1] + (3.9 - 2.55 * unit((km - 4) / 16)) / km)
      }
      air.set(time, night, extinction, 0.82 + 0.54 * night + 0.084 * (pipeline?.frame.kindled ?? 1))
      material.setVector3('eye', eye).setVector4('air', air)
      if (globes.mesh.isVisible) sculpture.setVector3('eye', eye).setVector4('air', air)
    },
    dispose() {
      plates.mesh.dispose(false, false)
      material.dispose()
      globes.mesh.dispose(false, false)
      sculpture.dispose()
      atlas.dispose()
      cache.clear()
    },
  }
}
