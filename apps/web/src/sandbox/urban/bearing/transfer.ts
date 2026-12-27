import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import type { Road } from '../../simulation/sites'
import type { V } from '../../vessel/geometry'
import type { Streets } from '../batches'
import type { Capital, Ward } from '../chart'
import { stock } from '../terminal/profiles'
import { corridors, reservations, survey } from '../undercroft/survey'

// Local metre stations, measured from the centreline of an unoccupied
// lift head. The offset variants put the long arm inside a corner of the
// ward and the short one under its exposed fascia. Neither projects past
// the floor. Only the 4.55m transfer level can carry a wider member.
const drawings = [
  [-36.5, 36.5],
  [-15.25, 48.75],
  [-15.25, 29.75],
] as const
const cs = [1, 0, -1, 0],
  sn = [0, 1, 0, -1]
const half = 10.5
type Box = [x: number, z: number, halfX: number, halfZ: number]

// Include every possible pendent room, even a room currently culled by
// the old road survey. A change of LOD can never put it through a girder.
function lobbies(w: Ward, seats: Box[]): Box[] {
  const [x, z, , , , , c, s] = w
  return survey(w, seats).map(([a, b, u, v, width]) => {
    const east = a - v * half - x,
      south = b - u * half - z
    const along = Math.abs(c * u + s * v)
    const across = Math.abs(c * v - s * u)
    return [
      east * c - south * s,
      east * s + south * c,
      along * width * 0.5 + across * half,
      along * half + across * width * 0.5,
    ]
  })
}

// Resolve the three standard shop drawings once, in the local coordinates
// of each shelf. Selected girders become reservations before the next
// bearing is inspected. No all-city spatial searches on the render path.
function seatsFor(city: Capital, theme: PortTheme, roads: readonly Road[]) {
  const seats = reservations(city)
  const clear = corridors(roads, theme)
  const assigned = new Uint8Array(city.bearings?.length ?? 0)
  // seat order within a ward follows the bearing list, even for an
  // interleaved survey. Keep the original index for the instance table.
  const ids = new Map<number, number[]>()
  for (const [id, [ward]] of (city.bearings ?? []).entries()) {
    let row = ids.get(ward)
    if (!row) ids.set(ward, (row = []))
    row.push(id)
  }
  for (const [ward, group] of seats) {
    const [x, z, u, v, y, , c, s] = city.wards[ward]
    if (group.every((q) => q[2] !== 11)) continue
    const occupied = lobbies(city.wards[ward], group)
    const row = ids.get(ward)!
    const blocked = (a: number, b: number, dx: number, dz: number, [e, f, r, j]: Box) =>
      Math.abs(e - a) < r + dx + 1.16 && Math.abs(f - b) < j + dz + 1.16
    for (let i = 0; i < group.length; i++) {
      const [tx, tz, r] = group[i]
      if (r !== 11) continue
      // Prefer transverse transfer over the shorter dimension when both
      // directions have sound bearings. Five metres clear of the mitre.
      const turn = u > v ? 1 : 0
      next: for (let shape = 0; shape < drawings.length; shape++) {
        const [l, h] = drawings[shape]
        const offset = (h + l) * 0.5,
          span = (h - l) * 0.5 + 0.28
        for (let k = 0; k < (offset ? 4 : 2); k++) {
          const q = (turn + k) % 4
          const a = tx + cs[q] * offset,
            b = tz - sn[q] * offset
          const dx = q % 2 ? half : span,
            dz = q % 2 ? span : half
          if (Math.abs(a) + dx > u - 5 || Math.abs(b) + dz > v - 5) continue
          if (
            group.some((t, j) => j !== i && blocked(a, b, dx, dz, t)) ||
            occupied.some((t) => blocked(a, b, dx, dz, t))
          )
            continue
          const axis = c * cs[q] - s * sn[q],
            out = c * sn[q] + s * cs[q]
          if (
            !clear(
              [x + c * a + s * b + out * half, z - s * a + c * b + axis * half, axis, out, span * 2, 0],
              y,
            )
          )
            continue
          occupied.push([a, b, dx, dz])
          assigned[row[i]] = shape * 4 + q + 1
          break next
        }
      }
    }
  }
  return assigned
}

// Cast transfer head. Two inclined lower flanges carry the load from
// the outer bearings back to the 21m shaft. No cap plane against the
// underside of the street and no thin coplanar surface under the web.
function girder(g: Works, theme: PortTheme, shape: number, detail: boolean) {
  const p = stock[theme],
    t = g.g
  const [l, r] = drawings[shape]
  const stations = [
    [l, -1.62],
    [-8.7, -4.47],
    [8.7, -4.47],
    [r, -1.62],
  ]
  const skin = theme === 'ice' ? p.shell : theme === 'badlands' ? p.rib : p.flank
  const w = 9.79
  const top = detail ? -0.733 : 0
  for (let j = 1; j < stations.length; j++) {
    const [a, y] = stations[j - 1],
      [b, h] = stations[j]
    const width = b - a
    const point = (side: number, edge: boolean, low: boolean): V => [
      edge ? b : a,
      low ? (edge ? h : y) : top,
      side * w,
    ]
    t.face(
      [point(-1, false, true), point(1, false, true), point(1, true, true), point(-1, true, true)],
      p.frame,
      [0, -1, 0],
    )
    for (const sign of [-1, 1]) {
      t.face(
        [
          point(sign, false, false),
          point(sign, true, false),
          point(sign, true, true),
          point(sign, false, true),
        ],
        j === 2 ? p.frame : skin,
        [0, 0, sign],
      )
      if (!detail || j === 2) continue
      const z = sign * 9.864
      t.beam(p.rib, [a, y + 0.265, z], [b, h + 0.265, z], 0.495, 0.613)
      const n = Math.ceil(width / 6.45)
      for (let k = 0; k < n; k++) {
        const f = (k + 0.5) / n
        const x = a + width * f
        const bottom = y + (h - y) * f + 0.39
        t.beam(p.frame, [x, bottom, z], [x, -0.63, z], 0.345, 0.419)
      }
      // An inspection light at the outer bearing, clear of the shaft.
      const x = j === 1 ? a + 1.77 : b - 1.77
      t.box(p.dark, [x, -0.743, z], [3.172, 0.393, 0.887])
      t.box(p.light, [x, -0.915, z], [2.838, 0.137, 0.769])
    }
  }
  for (const x of [l, r]) {
    t.face(
      [
        [x, -1.62, -w],
        [x, -1.62, w],
        [x, top, w],
        [x, top, -w],
      ],
      p.frame,
      [x, 0, 0],
    )
  }
  if (!detail) return
  const x = (l + r) * 0.5
  t.box(p.frame, [x, -0.447, 0], [r - l - 0.057, 0.779, 19.92])
  // Open at the contact face. The slab itself owns the entire soffit.
  const lid: V[] = [
    [l - 0.05, 0, 10.43],
    [r + 0.05, 0, 10.43],
    [r + 0.05, 0, -10.43],
    [l - 0.05, 0, -10.43],
  ]
  const bottom = lid.map(([a, , b]): V => [a, -0.294, b])
  for (let i = 0; i < 4; i++) {
    const k = (i + 1) % 4
    t.face([bottom[i], bottom[k], lid[k], lid[i]], p.rib, [sn[i], 0, cs[i]])
  }
  t.face(bottom, p.frame, [0, -1, 0])
}

export function transferHeads(
  streets: Streets,
  city: Capital,
  theme: PortTheme,
  roads?: readonly Road[],
) {
  if (!roads || !city.bearings?.length) return
  const assigned = seatsFor(city, theme, roads)
  if (!assigned.some(Boolean)) return
  const beams = drawings.map((_, shape) =>
    [false, true].map((detail) =>
      streets.part('transfer ' + shape + '/' + +detail, (g) => girder(g, theme, shape, detail)),
    ),
  )
  return (id: number, x: number, y: number, z: number, c: number, s: number, radius: number) => {
    const code = assigned[id] - 1
    if (code < 0 || !streets.visible(x, y - 2, z, 50)) return
    const turn = code % 4
    streets.stand(
      beams[code >> 2][+(radius < 527)],
      x,
      y,
      z,
      c * cs[turn] - s * sn[turn],
      s * cs[turn] + c * sn[turn],
    )
  }
}
