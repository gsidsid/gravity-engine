import type { Prepared } from '../port/prepared'
import type { Scene } from '@babylonjs/core/scene'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'

// A roof terrace has four vertical walls and one roof. Opposing walls
// cannot both face the lens. Select one of each pair at the vertex, using
// the actual centre of this tier, including a setback or an offset tower.
// The bend of the chart moves vertices in Y only, preserving these planes.
const corners = [0, 2, 1, 0, 3, 2]
const normals = [[0,-1],[1,0],[0,1],[-1,0]]

/** Only collapse known, outward-facing and identical stock. The two
 * wall drawings can have different colours, heights and window maps. */
export function pairedWalls({ data, panel }: Prepared) {
  const { position:p, normal, indices } = data
  const count = p.length / 3
  if (!panel || !count || count % 20 || indices.length !== count * 1.5) return false
  for (let tier = 0; tier < count; tier += 20) {
    for (let side = 0; side < 4; side++) {
      const first = tier + 4 * side
      const [x,z] = normals[side]
      const axis = x ? 0 : 2
      for (let k = 0; k < 6; k++)
        if (indices[first * 1.5 + k] !== first + corners[k]) return false
      // Verify the actual winding as well as the supplied normals.
      const a = 3*first
      const across = x ? 2 : 0
      if (!((x-z) * (p[a+3+across] - p[a+across]) > 0 && p[a+1] > p[a+7] &&
            p[a+1] === p[a+4] && p[a+7] === p[a+10] &&
            p[a+across] === p[a+9+across] && p[a+3+across] === p[a+6+across])) return false
      for (let i = first; i < first + 4; i++) {
        if (normal[3*i] !== x || normal[3*i+1] !== 0 || normal[3*i+2] !== z ||
            p[3*i+axis] !== p[3*first+axis]) return false
        if (side >= 2) continue
        // Only panel stock stays on the primary vertex.
        for (let k = 0; k < 4; k++) if (panel[4*i+k] !== panel[4*(i+8)+k]) return false
        if (!((x+z) * (p[3*i+axis] - p[3*(i+8)+axis]) > .02)) return false
      }
    }
    for (let k = 24; k < 30; k++) {
      const v = indices[tier * 1.5 + k]
      if (!(v >= tier+16 && v < tier+20 && normal[3*v] === 0 && normal[3*v+1] === 1 && normal[3*v+2] === 0)) return false
    }
  }
  return true
}

export function wallIndices(indices: ArrayLike<number>) {
  const kept: number[] = []
  for (let i = 0; i < indices.length; i++) if (i%30 < 12 || i%30 >= 24) kept.push(indices[i])
  return kept
}

/** Signed coordinate of a wall pair's middle, along the first normal.
 * The unused channel of the UV2 strip carries this value at no extra cost. */
export function wallMiddle({position, normal}: Prepared['data'], i: number) {
  if (i % 20 >= 8) return 0
  const k = 3 * i
  return .5 * (normal[k] * (position[k] + position[k+24]) +
    normal[k+2] * (position[k+2] + position[k+26]))
}

/** Instances are metric yaw rotations in a translated, yawed site chart.
 * Use the live camera for the draw, including an orthographic overview. */
export function wallView(scene: Scene, mesh: AbstractMesh) {
  const camera = scene.activeCamera
  if (!camera || !mesh.metadata.pairedWalls) {
    return [0,0,0,0] as const
  }
  const world = mesh.getWorldMatrix().m
  const eye = camera.globalPosition
  const orthographic = camera.mode === 1
  const view = scene.getViewMatrix().m
  const sign = scene.useRightHandedSystem ? 1 : -1
  const x = orthographic ? sign*view[2] : eye.x-world[12]
  const z = orthographic ? sign*view[10] : eye.z-world[14]
  return [x*world[0]+z*world[2],x*world[8]+z*world[10],orthographic?0:1,0] as const
}
