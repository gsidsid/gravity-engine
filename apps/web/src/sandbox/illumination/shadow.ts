import { Matrix } from '@babylonjs/core/Maths/math.vector.js'
import type { Scene } from '@babylonjs/core/scene'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { RenderTargetTexture } from '@babylonjs/core/Materials/Textures/renderTargetTexture'
import type { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator'
import type { Placements } from './placements.ts'
import { instances } from './bounds.ts'

type Rect = { x0: number; y0: number; x1: number; y1: number }
const empty = (): Rect => ({ x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity })
function expand(a: Rect, b: Rect) {
  a.x0 = Math.min(a.x0, b.x0)
  a.y0 = Math.min(a.y0, b.y0)
  a.x1 = Math.max(a.x1, b.x1)
  a.y1 = Math.max(a.y1, b.y1)
}
function overlaps(a: Rect, b: Rect) {
  return a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1
}

// Project the local box in the directional light's orthographic frame.
// Two texels for normal bias plus one for rasterization at the boundary.
export function project(
  out: Rect,
  m: ArrayLike<number>,
  c: { x: number; y: number; z: number },
  r: { x: number; y: number; z: number },
  half: number,
) {
  const x = c.x * m[0] + c.y * m[4] + c.z * m[8] + m[12] + 1
  const y = c.x * m[1] + c.y * m[5] + c.z * m[9] + m[13] + 1
  const w = r.x * Math.abs(m[0]) + r.y * Math.abs(m[4]) + r.z * Math.abs(m[8])
  const h = r.x * Math.abs(m[1]) + r.y * Math.abs(m[5]) + r.z * Math.abs(m[9])
  out.x0 = Math.floor((x - w) * half) - 3
  out.y0 = Math.floor((y - h) * half) - 3
  out.x1 = Math.ceil((x + w) * half) + 3
  out.y1 = Math.ceil((y + h) * half) + 3
}

type Batch = {
  mesh: AbstractMesh
  enabled: boolean
  footprints: Rect[]
  poses?: Float32Array
}

function enabled(mesh: AbstractMesh) {
  return mesh.isVisible && mesh.isEnabled() && mesh.visibility !== 0
}

function sameProjection(a: Matrix, b: Matrix) {
  // Only the offset picks up roundoff when combining the site's translation
  // with its inverse in the light view. A small angular change, on the other
  // hand, can move a long shadow several texels at the edge of the atlas.
  for (let i = 0; i < 16; ++i) {
    if (Math.abs(a.m[i] - b.m[i]) > (i < 12 ? 1e-10 : 1e-6)) return false
  }
  return true
}

// The site and its directional light translate together during a rebase.
// Retain the 4096² depth attachment and repaint both the old and new
// footprint of moving occluders, including any fixed structures behind
// them. The light transform used to sample the map still updates normally.
export function cacheSun(
  scene: Scene,
  target: RenderTargetTexture,
  generator: ShadowGenerator,
  drawing: () => boolean,
  prefix: Placements,
) {
  const engine = scene.getEngine()
  const site = Matrix.Zero(),
    frame = Matrix.Zero(),
    model = Matrix.Zero()
  const placement = Matrix.Zero(),
    projected = Matrix.Zero()
  const crop = Matrix.Zero(),
    clip = Matrix.Zero()
  const batches: Batch[] = []
  const selected: AbstractMesh[] = []
  const painted = new Set<AbstractMesh>()
  const dirty = empty()
  let ready = false,
    clipped = false,
    cleared = false
  let size = 0
  const restore = engine.onContextRestoredObservable.add(() => {
    ready = false
    target.resetRefreshCounter()
  })
  const select: NonNullable<typeof target.getCustomRenderList> = (_face, list, count) => {
    if (!drawing()) return null
    painted.clear()
    selected.length = 0
    if (!list || !count || !list[0].parent) {
      batches.length = 0
      ready = false
      return null
    }
    const root = list[0].parent
    const light = scene.getTransformMatrix()
    root.getWorldMatrix().multiplyToRef(light, frame)
    const width = target.getRenderWidth()
    // A non-translational change, new caster set or failed warmup must
    // repaint the whole map. Never treat missing shader draws as cached.
    ready &&=
      size === width &&
      batches.length === count &&
      sameProjection(frame, site) &&
      batches.every(
        ({ mesh, footprints, enabled: wasEnabled }, i) =>
          mesh === list[i] &&
          enabled(mesh) === wasEnabled &&
          footprints.length === ((mesh as Mesh).thinInstanceCount || 1),
      )
    size = width
    if (!ready) {
      site.copyFrom(frame)
      batches.length = 0
    }
    dirty.x0 = dirty.y0 = size
    dirty.x1 = dirty.y1 = 0
    for (let i = 0; i < count; ++i) {
      const mesh = list[i]
      const roof = !!mesh.metadata?.movingRoof
      const fixed = mesh.parent === root && !mesh.metadata?.gravityMobile && !roof
      if (ready && fixed) continue
      const data = instances(mesh)
      if (!data && (mesh as Mesh).thinInstanceCount) {
        ready = false
        batches.length = 0
        return null
      }
      const length = data ? (mesh as Mesh).thinInstanceCount : 1
      const batch = (batches[i] ??= {
        mesh,
        enabled: enabled(mesh),
        footprints: Array.from({ length }, empty),
        poses: roof && data ? new Float32Array(16 * length) : undefined,
      })
      mesh.computeWorldMatrix().multiplyToRef(light, model)
      const { center, extendSize } = mesh.getRawBoundingInfo().boundingBox
      for (let j = 0; j < length; ++j) {
        const box = batch.footprints[j]
        if (data) {
          const offset = j * 16
          const saved = batch.poses
          if (saved) {
            let changed = !ready
            for (let k = offset; k < offset + 16; ++k) {
              if (saved[k] !== data[k]) changed = true
              saved[k] = data[k]
            }
            if (!changed) continue
          }
          Matrix.FromArrayToRef(data, offset, placement)
          placement.multiplyToRef(model, projected)
        }
        if (ready) expand(dirty, box)
        project(box, data ? projected.m : model.m, center, extendSize, size / 2)
        if (ready) expand(dirty, box)
      }
    }
    if (!ready) return null
    if (
      Math.min(size, dirty.x1) <= Math.max(0, dirty.x0) ||
      Math.min(size, dirty.y1) <= Math.max(0, dirty.y0)
    )
      return selected
    // Re-express the light frustum in the dirty texels. Only the local
    // instance stream changes. The actual light and rasterization stay put.
    const w = dirty.x1 - dirty.x0,
      h = dirty.y1 - dirty.y0
    Matrix.ScalingToRef(size / w, size / h, 1, crop)
    crop.setTranslationFromFloats((size - dirty.x0 - dirty.x1) / w, (size - dirty.y0 - dirty.y1) / h, 0)
    light.multiplyToRef(crop, clip)
    for (const { mesh, footprints } of batches) {
      if (footprints.some((box) => overlaps(dirty, box)) && prefix.draw(mesh, clip)) selected.push(mesh)
    }
    return selected
  }
  target.getCustomRenderList = select
  // This observer runs before Babylon's normal PCF depth clear. Restrict
  // the clear and the caster draws to exactly the same rectangle.
  const clear = target.onClearObservable.add(
    (e, event) => {
      cleared = true
      if (!drawing()) {
        ready = false
        batches.length = 0
      }
      if (!ready) return
      const x = Math.max(0, dirty.x0),
        y = Math.max(0, dirty.y0)
      const w = Math.min(size, dirty.x1) - x,
        h = Math.min(size, dirty.y1) - y
      if (w <= 0 || h <= 0) event.skipNextObservers = true
      else {
        e.enableScissor(x, y, w, h)
        clipped = true
      }
    },
    -1,
    true,
  )
  const paint = generator.onAfterShadowMapRenderMeshObservable.add((mesh) => {
    painted.add(mesh)
  })
  // A platform can share a StandardMaterial between the inspection glass
  // and the frame. Babylon skips vertex-alpha glass in a solid PCF pass.
  // That intentional omission must not look like a shader still loading.
  const complete = (mesh: AbstractMesh) =>
    painted.has(mesh) ||
    !enabled(mesh) ||
    (!generator.transparencyShadow && !!mesh.material?.needAlphaBlendingForMesh(mesh))
  const after = target.onAfterUnbindObservable.add(() => {
    prefix.restore()
    if (clipped) engine.disableScissor()
    clipped = false
    if (!cleared) return
    cleared = false
    ready =
      batches.length > 0 && (ready ? selected.every(complete) : batches.every((b) => complete(b.mesh)))
  })
  return () => {
    clear.remove()
    paint.remove()
    after.remove()
    restore.remove()
    prefix.restore()
    if (clipped) engine.disableScissor()
    if (target.getCustomRenderList === select) {
      target.getCustomRenderList = null
      target.resetRefreshCounter()
    }
  }
}
