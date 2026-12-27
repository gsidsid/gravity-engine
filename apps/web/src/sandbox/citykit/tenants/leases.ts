import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import type { Coating } from '../../vessel/geometry'

// A parcel carries one identity at all distances. The keys are approved
// families in the city survey. The wing keys below are a pair of exact
// ordinates from estates/sections or stacks/plans, not a proximity test.
export type Brand = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7
type Key = [bearingFloor: number, front: number]
export type Lease = {
  id: Brand
  family: number
  keys: Key[]
  base: Coating
  trim: Coating
  edge: Coating
  signal: Coating
  metal: Coating
}
const tones: [Coating, Coating, Coating, Coating, Coating][] = [
  [metal.grit(0x403637), metal.ceramic(0xe3d9c8), metal.enamel(0xaa7572), metal.optic(0xf4cdc0), metal.satin(0xa8988e)],
  [metal.carbon(0x2a2926), metal.enamel(0xc38a37), metal.grit(0x895735), metal.optic(0xf4b251), metal.satin(0x787068)],
  [metal.carbon(0x1e2125), metal.satin(0x4c5054), metal.enamel(0xac422c), metal.optic(0xf47853), metal.satin(0x777778)],
  [metal.enamel(0x183038), metal.satin(0x96aba9), metal.ceramic(0x83b4ae), metal.optic(0xade5d9), metal.satin(0x5e7e83)],
  [metal.grit(0x383139), metal.enamel(0x715978), metal.ceramic(0xcecccc), metal.optic(0xe2dae3), metal.satin(0x858188)],
  [metal.enamel(0x1c1e2b), metal.turned(0xafb2b8), metal.enamel(0x524177), metal.optic(0xc9b6ff), metal.satin(0x737889)],
  [metal.carbon(0x35302d), metal.ceramic(0xd5c6aa), metal.enamel(0xe19d37), metal.optic(0xffc86a), metal.satin(0x84807a)],
  [metal.grit(0x39464c), metal.grit(0xa2aba9), metal.ceramic(0x92c4c6), metal.optic(0xaff1ed), metal.satin(0x687678)],
]
function lease(family: number, id: Brand, ...keys: Key[]): Lease {
  const [base, trim, edge, signal, metal] = tones[id]
  return { family, id, keys, base, trim, edge, signal, metal }
}
export const tenants: Partial<Record<number, Lease>> = {
  31: lease(31, 7, [6, 23]),
  32: lease(32, 0, [41, 16], [85, 13]),
  36: lease(36, 6, [79, 21.42]),
  39: lease(39, 5, [6, 17]),
  58: lease(58, 1, [206, 17]),
  63: lease(63, 4, [178, 18.4]),
  149: lease(149, 4, [21, 14]),
  151: lease(151, 2, [27, 12]),
  155: lease(155, 1, [28, 14]),
  157: lease(157, 3, [28, -3], [28, 18]),
}

const tenancy = Symbol('office lease')
type Contract = Works & { [tenancy]?: Lease }

// This view is local to one signed building. A second asset appended
// into the same Works retains its own stock and placement conditions.
export function allocated(g: Works, sill: number, z: number) {
  const company = (g as Contract)[tenancy]
  return !!company && company.keys.some(([a, b]) => a === sill && b === z)
}

export function fitOut(w: Works, lease: Lease): Works {
  const source = w.g
  const g: typeof source = Object.create(source)
  // Limit the new material schedule to structural elevations. Keep the
  // existing window IDs, artwork, thermal plant and street-level stock.
  // Gantry also has a residential wing to the east of the leased tower.
  g.face = function (points, paint, out, normals, decal) {
    const substrate = paint[2]
    if (points[0][1] > 7.13 && (decal ?? -1) < 0 && !normals &&
        (substrate === 64 || substrate === 74 || substrate === 72 || substrate === 68) &&
        Math.abs(out[1]) < 0.083 * (Math.abs(out[0]) + Math.abs(out[2]))) {
      const y = points[0][1]
      if (points.some(q => Math.abs(q[1] - y) > 4.186) &&
          (lease.family !== 58 || points.every(([x, h]) => x <= 19.01 && x >= -44.1 && h >= 206 && h <= 267))) {
        if (substrate === 68) paint = lease.base
        else if (substrate === 64) paint = lease.trim
        else if (substrate === 74) paint = lease.id === 2 || lease.id === 5 ? lease.base : lease.metal
        else paint = lease.metal
      }
    }
    source.face.call(this, points, paint, out, normals, decal)
  }
  return Object.create(w, { g: { value: g }, [tenancy]: { value: lease } })
}
