import type { Road } from '../../simulation/sites'
import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { limbs } from '../../headhouses/section'
import { type V, type Coating, Y, add, mul } from '../../vessel/geometry'
import type { Hall } from '../chart'
import { local, shoulder, circulation, cross, kerb, threshold } from './survey'
import { avenue } from './finishes'

export function arrival(g: Works, theme: PortTheme, hall: Hall, roads: readonly Road[], origin: V) {
  const t = g.g
  const [, , y, d, c, s, , street, , curb] = hall
  const { road, walk, paint, dark, rib, frame, verge, light } = avenue[theme]
  const p = local(hall, origin),
    toe = shoulder(hall, roads)
  const { rows, tangent, bottom, first } = circulation(curb)
  const front: V = [s, 0, c],
    right: V = [c, 0, -s]
  const depth = y - origin[1] - d
  const drop = street - y
  // All elevations come from the same section curves. The upper and
  // lower surfaces of a warped road are split on the same diagonal.
  const slab = (m: Coating, a: V, b: V, c: V, d: V, out: V = Y) => {
    t.face([a, b, c], m, out)
    t.face([a, c, d], m, out)
  }
  const footing = (a: V): V => [a[0], depth, a[2]]
  const curbwall = (a: V, b: V, out: V, m = rib) => slab(m, a, b, footing(b), footing(a), out)
  const lift = (a: V, h: number): V => [a[0], a[1] + h, a[2]]
  const rail = (a: V, b: V) => g.fitting(frame, lift(a, 0.934), lift(b, 0.934), 0.094, 0.118)
  const post = (a: V) => g.fitting(frame, lift(a, -0.07), lift(a, 0.957), 0.147, 0.139)
  // One footway and two single-file drives. The mouths of both drives
  // fan out to meet the edge calculated from the adjoining road pieces.
  const contact = (u: number) => {
    const [x, h, z] = toe(u)
    return p(x, h, z)
  }
  const joint = (x: number, h: number) => p(x, h, curb - threshold)
  // Bank each lane to meet the elevation at its actual centre and
  // outer kerb. The bank eases out as the drive turns away from the road.
  const bank = (side: number) =>
    Math.min(
      0.9,
      0.08 - drop,
      Math.max(-0.9, toe(side * 7.1745)[1] + 0.5 * toe(side * 10.349)[1] - 1.5 * drop),
    )
  const leftBank = bank(-1),
    rightBank = bank(1)
  const at = (u: number) =>
    joint(u, drop + (u < 0 ? leftBank : rightBank) * Math.max(0, (Math.abs(u) - 4) / 5))
  const flare = (u: number, x: number) => [at(u), contact(x)]
  const sealer = (a: V, b: V) => {
    // Embed the leading millimetres of the edge below the road so a
    // curved shoulder cannot show a pinhole between adjacent stations.
    const offset: V = [0.205 * s, -0.038, 0.205 * c]
    const x = add(a, offset),
      z = add(b, offset)
    slab(road, a, b, z, x)
    curbwall(x, z, front)
  }
  const cuts = [-4, -3, -2, -1, 0, 1, 2, 3, 4]
  for (let i = 1; i < cuts.length; i++) {
    const [a, b] = flare(cuts[i - 1], cuts[i - 1]),
      [c, d] = flare(cuts[i], cuts[i])
    slab(walk, a, b, d, c)
    sealer(b, d)
  }
  for (const side of limbs) {
    const outward = mul(right, side)
    // Project edges into the neighbouring segment as well as the original
    // one when the street rounds a bend within the width of a threshold.
    const cuts = [0, 0.102, 0.23, 0.397, 0.563, 0.721, 0.88, 1]
    for (let j = 1; j < cuts.length; j++) {
      const f = cuts[j - 1],
        k = cuts[j]
      const [a, b] = flare(side * (4 + f * 5), side * (4 + f * 6.349))
      const [c, d] = flare(side * (4 + k * 5), side * (4 + k * 6.349))
      slab(j === 1 || j === cuts.length - 1 ? dark : road, a, b, d, c)
      sealer(b, d)
      if (j === cuts.length - 1) curbwall(c, d, outward)
    }
    const point = (i: number, u: number) => {
      const { x, z, f, v, u: q } = rows[i]
      const bank = side === 1 ? rightBank : leftBank
      const h = (drop + bank * (0.5 + (u / 5) * Math.max(0, 1 - 3 * f))) * (1 - f)
      return p(side * (q + u * x), h, v + u * z)
    }
    const beforeTurn = (first > 0.01 ? 1 : 0) + 5
    const afterTurn = beforeTurn + 4
    const gardenEnd = p(side * tangent, 0, cross + 3.4)
    const profile = [-2.5, -2.126, -1.99, 1.99, 2.126, 2.5]
    const tone = [dark, paint, road, paint, dark]
    for (let i = 1; i < rows.length; i++) {
      for (let j = 1; j < profile.length; j++) {
        const a = profile[j - 1],
          b = profile[j]
        slab(tone[j - 1], point(i - 1, a), point(i - 1, b), point(i, b), point(i, a))
      }
      const last = rows[i - 1],
        now = rows[i]
      const normal = add(mul(outward, now.x + last.x), mul(front, now.z + last.z))
      curbwall(point(i - 1, 2.5), point(i, 2.5), normal)
      const a = point(i - 1, 2.283),
        b = point(i, 2.283)
      if (i > 1 && i < rows.length - 1) {
        const straight = i > beforeTurn && i <= afterTurn
        if (straight) {
          const inset = mul(outward, 0.044)
          rail(add(a, inset), add(b, mul(inset, -1)))
        } else rail(a, b)
        if (straight || i === beforeTurn || i % 2 === 0 || i === rows.length - 2) post(b)
        if (i === 2) post(a)
      }
      if (i === beforeTurn || i === afterTurn) {
        t.beam(light, lift(b, 0.828), lift(b, 1.029), 0.196, 0.215)
      }
      // Sloped landscaped earth between the driveway and garden floors.
      // The inside of the turn is a covered end to the pocket.
      if (i > afterTurn) t.face([point(i - 1, -2.5), point(i, -2.5), gardenEnd], verge, Y)
      else if (i > beforeTurn) {
        const garden = (u: number, f: number) => p(u * side, 0, cross + 3.4 * f)
        const a = point(i - 1, -2.5),
          bb = point(i, -2.5)
        const c = garden(now.u, 1),
          dd = garden(last.u, 1)
        slab(verge, a, bb, c, dd)
        slab(walk, c, dd, garden(last.u, 0), garden(now.u, 0))
      } else if (now.u > last.u + 0.001) {
        const inner = (u: number) => p(side * u, 0, cross + (3.4 * (u - 4)) / (bottom - 4))
        slab(verge, point(i - 1, -2.5), point(i, -2.5), inner(now.u), inner(last.u))
      }
    }
    t.face(
      [p(4 * side, 0, cross), p(bottom * side, 0, cross), p(bottom * side, 0, cross + 3.4)],
      walk,
      Y,
    )
    // The carriageway and the footway rise at different rates. The
    // garden has a separate return just under its own exposed lip.
    const corner = p(side * 4, 0, cross)
    const nose = point(beforeTurn - 5, -2.5)
    if (first > 0.01) {
      curbwall(point(0, -2.5), nose, mul(right, -side), frame)
    }
    curbwall(nose, corner, mul(right, -side), frame)
    // Fixed grade and slip-resistant paint across the landing.
    const landing = (a: number, b: number, z: number, w: number, m: Coating) => {
      slab(m, p(side * a, 0, z), p(side * b, 0, z), p(side * b, 0, w), p(side * a, 0, w))
    }
    landing(4, tangent, kerb, kerb + 0.374, dark)
    landing(4, tangent, kerb + 0.374, kerb + 0.51, paint)
    landing(4, tangent, kerb + 0.51, cross - 0.51, road)
    landing(4, tangent, cross - 0.51, cross - 0.374, paint)
    landing(4, tangent, cross - 0.374, cross, dark)
    for (let j = 0; j < 4; j++) {
      landing(j, j + 0.466, kerb, cross, paint)
      landing(j + 0.466, j + 1, kerb, cross, road)
    }
  }

  // A direct walk for foot traffic. Divide deep drops into individual
  // risers, with a short landing at the road to absorb its crossfall.
  const steps = -drop / (curb - threshold - cross) > 0.124 ? Math.ceil(-drop / 0.179) : 1
  const end = curb - threshold
  const foot = (i: number, k: number, h: number) => p(k * 4, h, cross + ((end - cross) * i) / steps)
  for (let j = 1; j <= steps; j++) {
    const h = (drop * (j - 1)) / steps,
      v = (drop * j) / steps
    const stair = steps > 1
    const frontL = stair ? foot(j, -1, h) : at(-4),
      frontR = stair ? foot(j, 1, h) : at(4)
    const left = foot(j - 1, -1, h),
      rightEdge = foot(j - 1, 1, h)
    slab(j % 6 === 0 ? rib : walk, left, rightEdge, frontR, frontL)
    if (stair) {
      const a = j === steps ? at(-4) : foot(j, -1, v)
      const b = j === steps ? at(4) : foot(j, 1, v)
      slab(frame, frontL, frontR, b, a, front)
    }
    curbwall(left, frontL, mul(right, -1), frame)
    curbwall(rightEdge, frontR, right, frame)
  }
  for (const side of limbs) {
    const count = Math.ceil((curb - cross) / 3.141)
    const point = (f: number) => p(side * 3.818, drop * f, cross + (end - cross) * f)
    rail(point(0), point(1))
    for (let j = 0; j <= count; j++) post(point(j / count))
  }
}
