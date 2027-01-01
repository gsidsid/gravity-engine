import { wingSpring } from '../sandbox/vessel/shape.ts'
import { simplerLevels, simplifierReady } from './assets/simpler.mjs'

/** A copy for the worker. The live hull, its ray geometry, cuts and bounds
 * always use the source indices. Each returned level only addresses the
 * original GPU vertex streams. */
export type DetailSource = {
  position: Float32Array
  normal: Float32Array
  color: Float32Array
  uv: Float32Array
  uv2: Float32Array
  plate?: Float32Array
  indices: Uint32Array | Uint16Array
}

export type DetailLevel = { index: Uint32Array; error: number }

function tile(v: DetailSource, i: number) {
  return Math.floor(v.uv[2 * i] * 4) + 4 * Math.floor(v.uv[2 * i + 1] * 4)
}

// The station deliberately splits vertices at every flat face. Weld them
// only for deciding which borders to pin. Interior edges of a painted arc
// can move, never a boundary between atlas cells, finishes or pigments.
function stationBorders(v: DetailSource, held: Uint8Array) {
  const at = new Map<string, number>(), owner = new Uint32Array(held.length)
  const { position: p, color, uv2 } = v
  for (let i = 0; i < held.length; i++) {
    const key = p[3 * i] + ',' + p[3 * i + 1] + ',' + p[3 * i + 2]
    const first = at.get(key)
    if (first === undefined) {
      at.set(key, i)
      owner[i] = i
      continue
    }
    owner[i] = first
    if (held[i] || tile(v, i) !== tile(v, first) ||
      uv2[2 * i] !== uv2[2 * first] || uv2[2 * i + 1] !== uv2[2 * first + 1] ||
      color[4 * i] !== color[4 * first] || color[4 * i + 1] !== color[4 * first + 1] ||
      color[4 * i + 2] !== color[4 * first + 2]) held[first] = 1
  }
  for (let i = 0; i < held.length; i++) held[i] = held[owner[i]]
}

function keep(v: DetailSource, i: number, station: boolean) {
  const u = v.uv[i * 2], t = v.uv[i * 2 + 1]
  // Glass, signals and luminous lamps keep even subpixel vertices.
  if (Math.abs(v.uv2[i * 2 + 1]) > 2.5) return true
  if (station) {
    // Preserve solar cells, hazard bands, designations, panes and placards.
    const id = tile(v, i)
    return id === 4 || id === 5 || id === 6 || id === 8 || id === 10
  }
  // Lock lettering, the corners of service panels and the line where each
  // plated patch meets its neighbour. Keep interior curvature adaptive.
  return u >= 0 || !!v.plate?.[3 * i + 2] && (u === -2 || u === -3 || t === 0 || t === 1)
}

// The fold shader deforms tips beyond this point under aerodynamic load.
// Pin whole triangles across the hinge, including vertices just inboard,
// so even a fully loaded wing follows the original skin at every level.
function holdWings({ position, indices }: DetailSource, held: Uint8Array) {
  let sprung = false
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i], b = indices[i + 1], c = indices[i + 2]
    if (Math.abs(position[3 * a + 2]) <= wingSpring &&
        Math.abs(position[3 * b + 2]) <= wingSpring &&
        Math.abs(position[3 * c + 2]) <= wingSpring) continue
    held[a] = held[b] = held[c] = 1
    sprung = true
  }
  return sprung
}

/** The same 16-float layout as RaySynapse's asset compiler. Its simplifier
 * consumes normals, UVs and all four paint channels including baked sky.
 * The tangent slot is unused. No camera ever runs this work. */
export async function detailGeometry(v: DetailSource, station: boolean): Promise<DetailLevel[]> {
  const n = v.position.length / 3
  const vertex = new Float32Array(n * 16), held = new Uint8Array(n)
  for (let i = 0; i < n; i++) {
    const offset = 16 * i
    for (let c = 0; c < 3; c++) {
      vertex[offset + c] = v.position[3 * i + c]
      vertex[offset + 3 + c] = v.normal[3 * i + c]
    }
    vertex[offset + 6] = v.uv[2 * i]
    vertex[offset + 7] = v.uv[2 * i + 1]
    for (let c = 0; c < 4; c++) vertex[offset + 12 + c] = v.color[4 * i + c]
    if (keep(v, i, station)) held[i] = 1
  }
  const sprung = !station && holdWings(v, held)
  if (station) stationBorders(v, held)
  await simplifierReady
  // The station has split face normals on every quad. Allow the importer
  // to simplify across those seams, never to prune an isolated component.
  // Targeting half the station at once only fits beyond ten kilometres.
  if (station) return simplerLevels(vertex, v.indices, 0, { held, flags: ['Permissive'], ratio: .8 })
  // On the plated hull a unit UV spans a small service panel. Treating
  // that as half a wingspan pushes collapses onto the silhouette. The
  // larger first step preserves baked sky gradients at chase distances.
  // Keep the hinge pinned even at the far level.
  return simplerLevels(vertex, v.indices, 0, sprung
    ? { held, firstRatio: .61, ratio: .52, weight: .15 } : { held })
}
