import type { SubMesh } from '@babylonjs/core/Meshes/subMesh'

type Key = {
  pass: number
  layer: number
  mesh: number
  material?: number
  series: boolean
  effect: number
  near?: number
}

/** Cache only numbers and flags for this pass. A changed camera, a new
 * material or a replacement shader must be visible at the next draw. */
export function drawOrder(layer: (part: SubMesh) => number, distance: (part: SubMesh) => number) {
  let pass = 0
  const keys = new WeakMap<SubMesh, Key>()

  function key(part: SubMesh) {
    let row = keys.get(part)
    if (row?.pass === pass) return row
    const phase = layer(part)
    const mesh = part.getMesh(), material = mesh.material
    if (!row) {
      row = { pass, layer: phase, mesh: 0, series: false, effect: 0 }
      keys.set(part, row)
    }
    row.pass = pass
    row.layer = phase
    row.mesh = mesh.uniqueId
    row.material = material?.uniqueId
    row.series = !!material && 'series' in material
    row.effect = part.effect?.uniqueId ?? -1
    row.near = undefined
    return row
  }

  return {
    begin() { ++pass },
    compare(a: SubMesh, b: SubMesh) {
      const x = key(a), y = key(b)
      // Babylon falls back to both mesh IDs if either material is absent.
      return x.layer - y.layer ||
        (x.material === undefined || y.material === undefined ? x.mesh - y.mesh : x.material - y.material) ||
        (x.series ? x.effect - y.effect : 0) ||
        (x.near ??= distance(a)) - (y.near ??= distance(b))
    },
  }
}
