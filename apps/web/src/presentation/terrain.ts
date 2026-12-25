import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Scene } from '@babylonjs/core/scene'
import {
  fromAsset,
  locate,
  toAsset,
  toAssetRotation,
  type Policy,
  type Vec3,
  type Quat,
} from './space.ts'
import { fetchPinned } from './library.ts'
import { MiB } from './glb.ts'

// gravity-surface --terrain returns the kernel's indexed lattice, including
// its choice of diagonals and shared boundary vertices. Never triangulate a
// second visual height field. Collision skirts are intentionally absent.
export type TerrainData = {
  version: 1
  frame: string
  epoch_us: string
  omega_rad_s: Vec3
  origin_m: Vec3
  orientation_xyzw: Quat
  vertices_m: Vec3[]
  tiles: { tile_xy: [number, number]; triangles: [number, number, number][] }[]
  boundary: [number, number][]
}

export async function fetchTerrain(
  url: URL,
  revision: string,
  signal?: AbortSignal,
): Promise<TerrainData> {
  const data = await fetchPinned(url, { sha256: revision }, 4 * MiB, signal)
  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(data))
}

function patch(scene: Scene, data: TerrainData, revision: string) {
  const {
    vertices_m: vertices,
    tiles,
    orientation_xyzw: q,
    omega_rad_s: omega,
    origin_m: origin,
  } = data
  const valid = (v: Vec3) => v.length === 3 && v.every(Number.isFinite)
  if (
    scene.floatingOriginMode ||
    !scene.useRightHandedSystem ||
    data.version !== 1 ||
    !data.frame ||
    !revision ||
    !/^-?[0-9]{1,19}$/.test(data.epoch_us) ||
    !valid(origin) ||
    !valid(omega) ||
    Math.hypot(...omega) > 0.1 ||
    q.length !== 4 ||
    !q.every(Number.isFinite) ||
    Math.abs(Math.hypot(...q) - 1) > 1e-6 ||
    !tiles.length ||
    tiles.length > 64 ||
    !vertices.length ||
    vertices.length > 64 * 289
  )
    throw Error('Unsupported terrain version, frame or dimensions')
  const positions: number[] = [],
    indices: number[] = [],
    normals: number[] = []
  const seen = new Set<string>()
  for (const point of vertices) {
    const key = point[1] + ',' + point[2]
    if (!valid(point) || seen.has(key) || point.some((v) => Math.abs(v) > 1e7))
      throw Error('Invalid or split terrain vertex')
    seen.add(key)
    positions.push(...toAsset(point))
  }
  const tileKeys = new Set<string>()
  for (const tile of tiles) {
    const key = tile.tile_xy.join(',')
    if (
      tile.tile_xy.length !== 2 ||
      !tile.tile_xy.every(Number.isInteger) ||
      tileKeys.has(key) ||
      tile.triangles.length !== 512
    )
      throw Error('Invalid terrain tile ' + key)
    tileKeys.add(key)
    for (const triangle of tile.triangles) {
      if (
        triangle.length !== 3 ||
        new Set(triangle).size !== 3 ||
        !triangle.every((i) => Number.isInteger(i) && i >= 0 && i < vertices.length)
      )
        throw Error('Invalid terrain triangle')
      indices.push(...triangle)
    }
  }
  VertexData.ComputeNormals(positions, indices, normals, { useRightHandedSystem: true })
  const geometry = new VertexData()
  geometry.positions = positions
  geometry.indices = indices
  geometry.normals = normals
  const initial = new Quaternion(...toAssetRotation(q))
  const center = new Vector3(...toAsset(origin))
  const axis = new Vector3(...toAsset(omega))
  const rate = axis.length()
  axis.normalize()
  const epoch = BigInt(data.epoch_us)
  const mesh = new Mesh('terrain.' + revision, scene)
  mesh.setEnabled(false)
  mesh.metadata = { revision }
  geometry.applyToMesh(mesh)
  const addresses = tiles.map((tile) => tile.tile_xy.slice())
  const frame = data.frame
  return {
    revision,
    mesh,
    frame,
    epoch,
    tileAt(face: number) {
      return Number.isInteger(face) ? addresses[Math.floor(face / 512)] : undefined
    },
    update(atUs: bigint, reference: string, policy: Policy) {
      const us = Number(atUs - epoch)
      if (reference !== frame || !Number.isSafeInteger(us) || policy.mode === 'backdrop')
        throw Error('Terrain epoch or frame mismatch')
      const spin = rate ? Quaternion.RotationAxis(axis, rate * us * 1e-6) : Quaternion.Identity()
      const world = center.applyRotationQuaternion(spin)
      const pose = locate(fromAsset([world.x, world.y, world.z]), policy)
      mesh.position.set(...pose.position)
      mesh.rotationQuaternion = spin.multiply(initial)
      mesh.scaling.setAll(pose.scale)
    },
  }
}

type Patch = ReturnType<typeof patch>
// Retain one visible patch while a newer request loads. A nearby interaction
// may pin it. Only the newest complete patch can be promoted on release.
export function terrainSlot(scene: Scene) {
  let active: Patch | undefined,
    waiting: Patch | undefined,
    closed = false,
    pins = 0,
    request = 0
  function promote() {
    if (!waiting || pins) return
    active?.mesh.dispose()
    active = waiting
    waiting = undefined
    active.mesh.setEnabled(true)
  }
  return {
    get current() {
      return active
    },
    pin() {
      if (!active || closed) throw Error('No active terrain')
      pins++
      let pinned = true
      return () => {
        if (!pinned) return
        pinned = false
        pins--
        promote()
      }
    },
    async replace(revision: string, load: () => Promise<TerrainData>, policy: Policy) {
      if (closed) throw Error('Disposed terrain slot')
      const generation = ++request
      waiting?.mesh.dispose()
      waiting = undefined
      const data = await load()
      if (closed || generation !== request) return false
      const next = patch(scene, data, revision)
      try {
        next.update(next.epoch, next.frame, policy)
      } catch (error) {
        next.mesh.dispose()
        throw error
      }
      waiting = next
      promote()
      return true
    },
    dispose() {
      closed = true
      active?.mesh.dispose()
      waiting?.mesh.dispose()
      active = waiting = undefined
    },
  }
}
