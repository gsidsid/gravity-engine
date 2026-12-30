import { Frustum } from '@babylonjs/core/Maths/math.frustum.js'
import { Matrix } from '@babylonjs/core/Maths/math.vector.js'
import type { Plane } from '@babylonjs/core/Maths/math.plane'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { fittingCount, type orderParts } from './islands.ts'
import { cameraStream } from './stream.ts'
import { stableFrustum } from './frustum.ts'
import { RADIUS } from '../simulation/body.ts'

type Detail = NonNullable<ReturnType<typeof orderParts>>

// The frustum is transformed to the model's local coordinates. This keeps
// camera rebases and non-uniform root scales out of the inner loop.
function outside(planes: Plane[], x: number, y: number, z: number, r: number) {
  for (let i = 0; i < 6; i++) {
    const p = planes[i],
      n = p.normal
    if (n.x * x + n.y * y + n.z * z + p.d < -r) return true
  }
  return false
}

export function instanceBatch(mesh: Mesh, parts?: Detail) {
  const scene = mesh.getScene(),
    engine = scene.getEngine()
  const sub = mesh.subMeshes?.[0]
  const placement = mesh._thinInstanceDataStorage
  const matrices = placement.matrixData
  const sphere = mesh.rawBoundingInfo?.boundingSphere
  if (
    !sphere ||
    !matrices ||
    !sub ||
    mesh.subMeshes.length !== 1 ||
    sub.indexStart ||
    sub.indexCount !== mesh.getTotalIndices() ||
    mesh.geometry?.meshes.length !== 1 ||
    mesh.hasVertexAlpha ||
    mesh.isPickable ||
    mesh.forcedInstanceCount ||
    matrices.length * sub.indexCount < 16 * 7500
  )
    return

  const extras = mesh._userThinInstanceBuffersStorage
  const kinds = Object.keys(extras?.data ?? {})
  if (kinds.some((k) => extras.strides[k] !== 4 || extras.data[k].length * 4 !== matrices.length))
    return
  const attributes = ['world0', 'world1', 'world2', 'world3']
  if (
    mesh
      .getVerticesDataKinds()
      .some((k) => mesh.getVertexBuffer(k)?.getIsInstanced() && !attributes.includes(k) && !kinds.includes(k))
  )
    return

  const capacity = matrices.length / 16
  const stream = cameraStream(mesh, engine, attributes, kinds)
  const source = placement.matrixBuffer
  const fixed = source?.isUpdatable() === false
  // Static blocks have authored prefixes. Their local origin need not
  // coincide with the batch centre. Use the nearest edge of the complete
  // sphere, in the live lens, and leave every other pass untrimmed.
  const bands: number[] | undefined = fixed && capacity === 1 && !parts ? mesh.metadata?.fittingBands : undefined
  const bound = mesh.getBoundingInfo().boundingSphere
  const reach = bound.center.length() + bound.radius + 8
  const cache = fixed && !parts && capacity >= 64 ? stableFrustum(reach) : undefined
  // Only the camera pass of these port materials bends the world vertex.
  // Independent shadow/reflection frusta are supplied explicitly and keep
  // the original, flat chart. Material bindings can change during loading.
  let lastBend = 0, lastRoot: Matrix | undefined
  let previousCount = 0,
    previousVisible = 0
  const order = new Uint32Array(capacity)
  const levels = new Uint32Array(capacity)
  const clip = Matrix.Identity()
  const planes = Frustum.GetPlanes(clip)
  const { x, y, z } = sphere.center
  const indices = sub.indexCount
  let original = 0,
    cached = -1

  function restore() {
    if (!original) return
    stream.restore()
    mesh.thinInstanceCount = original
    sub.indexStart = 0
    sub.indexCount = indices
    original = 0
  }

  return {
    draw(view: Matrix, focus: number, independent?: Matrix) {
      const count = mesh.thinInstanceCount
      if (
        !count ||
        count > capacity ||
        placement.matrixData !== matrices ||
        placement.matrixBuffer !== source ||
        scene.needsPreviousWorldMatrices ||
        scene.forceWireframe ||
        scene.forcePointsCloud ||
        !mesh.material ||
        mesh.material.fillMode !== 0 ||
        mesh.material.needAlphaBlendingForMesh(mesh)
      )
        return
      const root = mesh.getWorldMatrix(), w = root.m
      // Use the lens-pass coefficient from land/curve.ts on native surfaces.
      const bend = !independent && 'terminalSurface' in mesh.material ? 0.5 / RADIUS : 0
      root.multiplyToRef(independent ?? scene.getTransformMatrix(), clip)
      Frustum.GetPlanesToRef(clip, planes, engine.isNDCHalfZRange)
      const stable = cache?.unchanged(planes)
      // A rebase can move both lens and train with no change to the flat
      // local planes. Their distance from the planet tangent has changed.
      if (stable && previousCount === count && lastBend === bend && (!bend || lastRoot?.equals(root))) {
        original = count
        if (!previousVisible) {
          sub.indexCount = 0
          return
        }
        if (previousVisible === count) return
        if (stream.ready) {
          mesh.thinInstanceCount = previousVisible
          stream.bind(previousVisible, false)
          return
        }
      }
      if (cache && bend) (lastRoot ??= Matrix.Identity()).copyFrom(root)
      lastBend = bend
      // A refresh inside the cache band can be one margin from its
      // nominal plane. Allow the other half of the band on the way out.
      const margin = (cache?.margin ?? 0) * (stable && bend ? 2 : 1)
      const m = view.m
      let ux = 0, uy = 0, uz = 0, up = 0, horizontal = 0
      if (bend) {
        // World vertical expressed in local coordinates. Almost every
        // city is yaw-only. Preserve the actual basis on tilted parents.
        if (!w[4] && !w[6] && w[5]) uy = 1 / w[5]
        else {
          root.invertToRef(clip)
          ux = clip.m[4]
          uy = clip.m[5]
          uz = clip.m[6]
        }
        up = Math.sqrt(ux * ux + uy * uy + uz * uz)
        // Bound horizontal stretch by the largest row sum of XZ * XZ^T.
        horizontal = Math.sqrt(Math.max(w[0]**2 + w[4]**2 + w[8]**2, w[2]**2 + w[6]**2 + w[10]**2) +
          Math.abs(w[0]*w[2] + w[4]*w[6] + w[8]*w[10]))
      }
      const verticalDepth = ux * m[2] + uy * m[6] + uz * m[10]
      const worldScale = parts || bands
        ? Math.sqrt(
            Math.max(
              m[0] ** 2 + m[1] ** 2 + m[2] ** 2,
              m[4] ** 2 + m[5] ** 2 + m[6] ** 2,
              m[8] ** 2 + m[9] ** 2 + m[10] ** 2,
            ),
          )
        : 1
      let changed = !fixed || !stream.ready,
        visible = 0
      let high = parts ? 0 : indices,
        low = indices
      for (let j = 0; j < count; j++) {
        const i = j * 16
        const a = matrices[i] * x + matrices[i + 4] * y + matrices[i + 8] * z + matrices[i + 12]
        const b = matrices[i + 1] * x + matrices[i + 5] * y + matrices[i + 9] * z + matrices[i + 13]
        const c = matrices[i + 2] * x + matrices[i + 6] * y + matrices[i + 10] * z + matrices[i + 14]
        const scale = Math.sqrt(
          Math.max(
            matrices[i] ** 2 + matrices[i + 1] ** 2 + matrices[i + 2] ** 2,
            matrices[i + 4] ** 2 + matrices[i + 5] ** 2 + matrices[i + 6] ** 2,
            matrices[i + 8] ** 2 + matrices[i + 9] ** 2 + matrices[i + 10] ** 2,
          ),
        )
        // Leave room for articulation, moving tracks and projection jitter.
        const radius = (sphere.radius + 2) * scale + 2
        let drop = 0, extra = 0
        if (bend) {
          const east = w[0]*a + w[4]*b + w[8]*c + w[12]
          const south = w[2]*a + w[6]*b + w[10]*c + w[14]
          drop = bend * (east*east + south*south)
          // The shader bends every vertex. The change across a sphere of
          // horizontal radius r is at most BEND * (2 * distance + r) * r.
          const r = horizontal * radius
          extra = up * bend * (2 * (Math.abs(east) + Math.abs(south)) + r) * r
          // The static cache bounds plane rotation at the flat centre.
          if (margin) extra += margin * up * drop / reach
        }
        if (outside(planes, a - ux*drop, b - uy*drop, c - uz*drop, radius + extra + margin)) continue
        if (bands && focus > 0 && worldScale * scale > 0) {
          const depth = Math.abs(a * m[2] + b * m[6] + c * m[10] + m[14] - verticalDepth * drop)
          const closest = depth / (scale * worldScale) - sphere.radius
          // Give long lines at the edge of a broad lens extra room.
          // At most 0.35 square pixels head-on, with a physical cap.
          const step = Math.min(2.4, 0.59 * closest / focus - 0.08)
          if (step > 0) high = fittingCount(bands, step * step)
        }
        if (parts) {
          const depth = Math.abs(
            matrices[i + 12] * m[2] + matrices[i + 13] * m[6] + matrices[i + 14] * m[10] + m[14] - verticalDepth * drop,
          )
          const footprint = (depth / (scale * worldScale) - parts.radius) / focus
          const step = Math.min(2.4, 0.79 * footprint - 0.08)
          const length = step > 0 ? parts.count(step * step) : indices
          levels[j] = length
          high = Math.max(high, length)
          low = Math.min(low, length)
        }
        if (order[visible] !== j) changed = true
        order[visible++] = j
      }

      original = count
      previousCount = count
      previousVisible = visible
      if (!visible) {
        cached = -1
        sub.indexCount = 0
        return
      }
      // One extra instanced draw is useful when a few close copies keep
      // distant copies at full tessellation. Pick a conservative split and
      // retain every part required by the nearest member of either group.
      let near = 0,
        shared = 0
      if ((high - low) * (visible - 1) > 7200) {
        const cut = (high + low) * 0.5
        for (let i = 0; i < visible; i++) {
          const slot = order[i]
          if (levels[slot] > cut) {
            order[i] = order[near]
            order[near++] = slot
          } else shared = Math.max(shared, levels[slot])
        }
        if ((high - shared) * (visible - near) < 7200) shared = 0
      }
      sub.indexCount = high
      if (!shared && visible === count) {
        cached = -1
        return
      }

      changed ||= cached !== visible || !!parts
      if (changed) {
        const dst = stream.reserve(capacity)
        for (let j = 0; j < visible; j++) {
          const src = order[j] * 16
          let at = j * 16
          for (let k = 0; k < 16; k++) dst[at++] = matrices[src + k]
        }
        let at = visible * 16
        for (let k = 0; k < kinds.length; k++) {
          const attr = extras.data[kinds[k]]
          for (let j = 0; j < visible; j++) {
            const src = order[j] * 4
            for (let w = 0; w < 4; w++) dst[at++] = attr[src + w]
          }
        }
        cached = visible
      }
      stream.bind(visible, changed, shared)
      sub.indexStart = shared
      sub.indexCount = high - shared
      mesh.thinInstanceCount = shared ? near : visible
    },
    restore,
    dispose() {
      restore()
      stream.dispose()
    },
  }
}
