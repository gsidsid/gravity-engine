import { ThinEngine } from '@babylonjs/core/Engines/thinEngine.js'
import { Matrix } from '@babylonjs/core/Maths/math.vector.js'
import type { Camera } from '@babylonjs/core/Cameras/camera'
import type { DataBuffer } from '@babylonjs/core/Buffers/dataBuffer'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'

const travel = 72
const perFrame = 8192 * 3
type Budget = ReturnType<typeof faceBudget>
export type Facing = NonNullable<ReturnType<typeof facing>>

// A stationary structure can switch between ordinary and close geometry.
// The yard packs subsets of these exact matrices into both live buffers.
// A face must be safely culled for every original pose, even a hidden one.
export const fixedAlternatives = new WeakMap<Mesh, Float32Array>()

export function faceBudget(camera: Camera) {
  return {
    camera,
    pass: -1,
    left: 0,
    transform: Matrix.Identity(),
    begin(pass: number) {
      this.pass = pass
      this.left = perFrame
    },
  }
}

// Enclose every eye position in prototype coordinates, including 72 m
// of travel in each site axis. The row sums of the inverse linear transform
// enclose that whole box even under unequal instance scales.
function envelope(
  box: Float64Array,
  poses: Float32Array | null,
  inverse: Matrix,
  x: number,
  y: number,
  z: number,
) {
  box.fill(Infinity, 0, 3)
  box.fill(-Infinity, 3)
  const count = poses?.length ?? 16
  for (let i = 0; i < count; i += 16) {
    if (poses) Matrix.FromArrayToRef(poses, i, inverse)
    else Matrix.IdentityToRef(inverse)
    const m = inverse.m
    if (m[3] || m[7] || m[11] || m[15] !== 1 || !(inverse.determinant() > 1e-6)) return false
    inverse.invert()
    for (let axis = 0; axis < 3; axis++) {
      const a = m[axis],
        b = m[axis + 4],
        c = m[axis + 8]
      const center = x * a + y * b + z * c + m[axis + 12]
      const r = travel * (Math.abs(a) + Math.abs(b) + Math.abs(c)) + 1
      if (!Number.isFinite(center) || !Number.isFinite(r)) return false
      box[axis] = Math.min(box[axis], center - r)
      box[axis + 3] = Math.max(box[axis + 3], center + r)
    }
  }
  return true
}

// The source winding is clockwise. A positive dot with the triangle's
// cross product means its back is toward the eye. Drop it only when the
// nearest corner of the eye box is on that side. Keep source draw order.
function append(
  p: Float32Array,
  src: ArrayLike<number>,
  box: Float64Array,
  out: Uint16Array | Uint32Array,
  start: number,
  stop: number,
  n: number,
) {
  for (let k = start; k < stop; k += 3) {
    const a = 3 * src[k],
      b = 3 * src[k + 1],
      c = 3 * src[k + 2]
    const x = p[a],
      y = p[a + 1],
      z = p[a + 2]
    const u = p[b] - x,
      v = p[b + 1] - y,
      w = p[b + 2] - z
    const i = p[c] - x,
      j = p[c + 1] - y,
      l = p[c + 2] - z
    const nx = v * l - w * j,
      ny = w * i - u * l,
      nz = u * j - v * i
    if (
      nx * (box[nx > 0 ? 0 : 3] - x) + ny * (box[ny > 0 ? 1 : 4] - y) + nz * (box[nz > 0 ? 2 : 5] - z) >
      0
    )
      continue
    out[n++] = src[k]
    out[n++] = src[k + 1]
    out[n++] = src[k + 2]
  }
  return n
}

export function facing(mesh: Mesh, budget: Budget) {
  const scene = mesh.getScene(),
    engine = scene.getEngine(),
    material = mesh.material
  const sub = mesh.subMeshes?.[0],
    geometry = mesh.geometry
  const placement = mesh._thinInstanceDataStorage,
    poses = placement.matrixData,
    buffer = placement.matrixBuffer,
    fixed = fixedAlternatives.get(mesh)
  if (
    !(engine instanceof ThinEngine) ||
    engine.version !== 2 ||
    !engine.getCaps().vertexArrayObject ||
    !scene.useRightHandedSystem ||
    !mesh.name.endsWith(' • launch facilities') ||
    material?.name !== 'Terminal • shell and glazing' ||
    (mesh.metadata?.gravityMobile && !fixed) ||
    !sub ||
    mesh.subMeshes.length !== 1 ||
    sub.indexStart ||
    sub.indexCount !== mesh.getTotalIndices() ||
    sub.indexCount % 3 ||
    sub.indexCount * Math.max(1, fixed ? fixed.length / 16 : mesh.thinInstanceCount) < 9600 ||
    !geometry ||
    geometry.meshes.length !== 1 ||
    mesh.isPickable ||
    mesh.hasVertexAlpha ||
    mesh.isVertexBufferUpdatable('position') ||
    mesh.isVertexBufferUpdatable('uv') ||
    mesh.isVerticesDataPresent('motorPhase') ||
    mesh.isVerticesDataPresent('motorDemand') ||
    (fixed && (!poses || fixed.length !== poses.length || !fixed.length || fixed.length % 16)) ||
    (poses && (!buffer || (!fixed && (buffer.isUpdatable() || poses.length !== 16 * mesh.thinInstanceCount)))) ||
    (!poses && mesh.hasThinInstances)
  )
    return
  const p = mesh.getVerticesData('position'),
    uv = mesh.getVerticesData('uv'),
    src = mesh.getIndices()
  if (
    !(p instanceof Float32Array) ||
    !uv ||
    uv.length * 3 !== p.length * 2 ||
    !src ||
    src.length !== sub.indexCount
  )
    return
  // PortFinish animates crew vertices with these UV tags.
  for (let i = 1; i < uv.length; i += 2) if (uv[i] < -1.87 && uv[i] > -3.45) return

  const box = new Float64Array(6)
  const count = src.length
  let x = 0,
    y = 0,
    z = 0,
    processed = 0,
    kept = 0,
    bound = false
  let out: Uint16Array | Uint32Array | undefined, index: DataBuffer | undefined
  function restore() {
    if (bound) sub.indexCount = count
    bound = false
  }
  const lost = engine.onContextRestoredObservable.add(() => {
    restore()
    index = undefined
    processed = 0
  })
  return {
    engine,
    select() {
      restore()
      const state = engine.depthCullingState
      if (
        budget.pass < 0 ||
        budget.pass !== engine.currentRenderPassId ||
        !scene.useRightHandedSystem ||
        scene.activeCamera !== budget.camera ||
        !state.cull ||
        state.frontFace !== 0x0900 ||
        state.cullFace !== 0x0405 || // GL_CW, GL_BACK
        scene.needsPreviousWorldMatrices ||
        scene.forceWireframe ||
        scene.forcePointsCloud ||
        scene._mirroredCameraPosition ||
        mesh.material !== material ||
        material.fillMode !== 0 ||
        !material.backFaceCulling ||
        !material.cullBackFaces ||
        material.needAlphaBlendingForMesh(mesh) ||
        mesh.skeleton ||
        mesh.morphTargetManager ||
        (mesh.metadata?.gravityMobile && !fixed) ||
        (fixed && (fixedAlternatives.get(mesh) !== fixed || !mesh.thinInstanceCount ||
          mesh.thinInstanceCount * 16 > fixed.length)) ||
        mesh.hasVertexAlpha ||
        mesh.hasInstances ||
        mesh.isAnInstance ||
        mesh.forcedInstanceCount ||
        mesh.geometry !== geometry ||
        mesh.subMeshes?.[0] !== sub ||
        sub.indexStart ||
        sub.indexCount !== count ||
        src.length !== count ||
        mesh.getIndices() !== src ||
        mesh.getVerticesData('position') !== p ||
        mesh.getVerticesData('uv') !== uv ||
        mesh._thinInstanceDataStorage !== placement ||
        placement.matrixData !== poses ||
        placement.matrixBuffer !== buffer ||
        mesh.isVerticesDataPresent('motorPhase') ||
        mesh.isVerticesDataPresent('motorDemand')
      )
        return
      const lens = scene.getProjectionMatrix().m
      if (
        !(lens[0] > 0 && lens[5] > 0) ||
        lens[11] !== -1 ||
        lens[15] ||
        lens[12] ||
        lens[13] ||
        lens[1] ||
        lens[3] ||
        lens[4] ||
        lens[7]
      )
        return
      const local = budget.transform
      mesh.getWorldMatrix().multiplyToRef(scene.getViewMatrix(), local)
      if (local.m[3] || local.m[7] || local.m[11] || local.m[15] !== 1 || !(local.determinant() > 1e-6))
        return
      local.invert()
      const m = local.m
      const movement = Math.max(Math.abs(m[12] - x), Math.abs(m[13] - y), Math.abs(m[14] - z))
      if (!Number.isFinite(movement)) return
      if (movement > travel) processed = 0
      if (processed !== src.length) {
        if (!budget.left) return
        if (!processed) {
          x = m[12]
          y = m[13]
          z = m[14]
          if (!envelope(box, fixed ?? poses, local, x, y, z)) return
          kept = 0
        }
        out ??= p.length / 3 > 65535 ? new Uint32Array(src.length) : new Uint16Array(src.length)
        const stop = Math.min(processed + budget.left, src.length)
        kept = append(p, src, box, out, processed, stop, kept)
        budget.left -= stop - processed
        processed = stop
        if (processed === src.length && kept > 0 && kept < src.length) {
          const data = out.subarray(0, kept)
          if (index) engine.updateDynamicIndexBuffer(index, data)
          else index = engine.createIndexBuffer(data, true)
        }
      }
      if (processed !== src.length || !kept || kept === src.length || !index) return
      sub.indexCount = kept
      bound = true
      return index
    },
    restore,
    dispose() {
      restore()
      lost.remove()
      if (index) engine._releaseBuffer(index)
      index = undefined
    },
  }
}
