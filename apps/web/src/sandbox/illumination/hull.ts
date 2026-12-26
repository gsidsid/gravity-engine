import { Matrix } from '@babylonjs/core/Maths/math.vector.js'
import type { Scene } from '@babylonjs/core/scene'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Geometry } from '@babylonjs/core/Meshes/geometry'
import type { RenderTargetTexture } from '@babylonjs/core/Materials/Textures/renderTargetTexture'
import type { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator'

type Caster = {
  mesh: AbstractMesh
  extent: Geometry['extend']
  count: number
  pose: Matrix
}

// Bound the change of *every* vertex under the difference of two orthographic
// transforms. Keep the original pose until an actual redraw, so a slow turn
// accumulates instead of staying below the threshold indefinitely.
export function stablePose(
  a: Matrix,
  b: Matrix,
  extent: Geometry['extend'],
  size: number,
  bias: number,
) {
  const { minimum: lo, maximum: hi } = extent
  for (let k = 0; k < 3; k++) {
    const x = a.m[k] - b.m[k],
      y = a.m[k + 4] - b.m[k + 4],
      z = a.m[k + 8] - b.m[k + 8]
    const t = a.m[k + 12] - b.m[k + 12]
    const lower =
      t + Math.min(x * lo.x, x * hi.x) + Math.min(y * lo.y, y * hi.y) + Math.min(z * lo.z, z * hi.z)
    const upper =
      t + Math.max(x * lo.x, x * hi.x) + Math.max(y * lo.y, y * hi.y) + Math.max(z * lo.z, z * hi.z)
    // 1/16 of a texel in X and Y. In Z stay well below the normal PCF
    // bias. The light matrix that samples the depth map still updates live.
    if (!(Math.max(-lower, upper) < (k === 2 ? bias * 0.125 : 0.125 / size))) return false
  }
  return true
}

export function cacheHull(
  scene: Scene,
  target: RenderTargetTexture,
  generator: ShadowGenerator,
  drawing: () => boolean,
) {
  const record: Caster[] = []
  const painted = new Set<AbstractMesh>()
  const current = Matrix.Zero()
  const none: AbstractMesh[] = []
  let ready = false,
    reuse = false,
    size = 0
  const restore = scene.getEngine().onContextRestoredObservable.add(() => {
    ready = false
    target.resetRefreshCounter()
  })
  const select: NonNullable<typeof target.getCustomRenderList> = (_face, list, count) => {
    if (!drawing()) return null
    reuse = false
    const width = target.getRenderWidth()
    let same = ready && size === width && count === record.length
    painted.clear()
    if (!list || !count) {
      ready = false
      record.length = 0
      return null
    }
    const light = scene.getTransformMatrix()
    for (let i = 0; i < count; i++) {
      const mesh = list[i] as Mesh
      const extent = mesh.geometry?.extend
      const indexCount = mesh.subMeshes?.[0]?.indexCount
      // The articulated trucks recompute their Geometry extent on every
      // stroke (updateVerticesData with updateExtends). Untracked animation
      // or skinning must take the ordinary pass.
      if (
        !extent ||
        !indexCount ||
        mesh.parent?.name !== 'KESTREL' ||
        mesh.subMeshes.length !== 1 ||
        !mesh.isVisible ||
        !mesh.isEnabled() ||
        mesh.visibility === 0 ||
        mesh.isAnInstance ||
        mesh.hasInstances ||
        mesh.hasThinInstances ||
        !mesh.isVertexBufferUpdatable ||
        mesh.skeleton ||
        mesh.morphTargetManager ||
        mesh.bakedVertexAnimationManager ||
        (mesh.isVertexBufferUpdatable('position') && mesh.name !== 'Kestrel • landing trucks')
      ) {
        ready = false
        record.length = 0
        return null
      }
      const prior = record[i]
      if (same) {
        mesh.computeWorldMatrix().multiplyToRef(light, current)
        same =
          mesh === prior.mesh &&
          extent === prior.extent &&
          indexCount === prior.count &&
          stablePose(current, prior.pose, extent, width, generator.bias)
      }
    }
    if (same) {
      reuse = true
      return none
    }
    size = width
    ready = false
    record.length = Math.min(count, record.length)
    for (let i = 0; i < count; i++) {
      const mesh = list[i] as Mesh
      const item = (record[i] ??= {
        mesh,
        extent: mesh.geometry!.extend,
        count: 0,
        pose: Matrix.Zero(),
      })
      item.mesh = mesh
      item.extent = mesh.geometry!.extend
      item.count = mesh.subMeshes[0].indexCount
      mesh.computeWorldMatrix().multiplyToRef(light, item.pose)
    }
    return null
  }
  target.getCustomRenderList = select
  const clear = target.onClearObservable.add(
    (_e, event) => {
      if (!drawing()) {
        ready = false
        record.length = 0
      } else if (reuse) event.skipNextObservers = true
    },
    -1,
    true,
  )
  const paint = generator.onAfterShadowMapRenderMeshObservable.add((m) => {
    painted.add(m)
  })
  const done = target.onAfterUnbindObservable.add(() => {
    if (!reuse && drawing()) ready = record.length > 0 && record.every((item) => painted.has(item.mesh))
    reuse = false
  })
  return () => {
    restore.remove()
    clear.remove()
    paint.remove()
    done.remove()
    if (target.getCustomRenderList === select) {
      target.getCustomRenderList = null
      target.resetRefreshCounter()
    }
  }
}
