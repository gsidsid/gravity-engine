import { house, wall, type District, type House, type Wall } from '../../../commons/district'
import type { Point, Plan } from '../../../commons/plans'
import { corners, terraces, type Berth } from '../berths'
import { tenants } from '../tenancy'
import { frame } from './frame'

export type Gate = {
  level: number
  host: number
  edge: number
  terrace: number
  room: number
  code: number
  x: number
  half: number
  head: number
  from: Point
  to: Point
}

export const apron = 1.68
const radius = 0.735

// Clip the path of a pedestrian or a hand trolley against an expanded
// convex footprint. A mitred clearance at corners errs on the safe side.
export function cuts(outline: Point[], p: Point, q: Point, clearance: number) {
  let lo = 0,
    hi = 1
  for (let i = 0; i < outline.length; i++) {
    const a = outline[i],
      b = outline[(i + 1) % outline.length]
    const x = a[1] - b[1],
      z = b[0] - a[0]
    const edge = x * a[0] + z * a[1] + clearance * Math.hypot(x, z)
    const u = x * p[0] + z * p[1] - edge,
      v = x * q[0] + z * q[1] - edge
    if (u > 0 && v > 0) return false
    if (u > 0) lo = Math.max(lo, u / (u - v))
    if (v > 0) hi = Math.min(hi, u / (u - v))
    if (lo > hi) return false
  }
  return true
}

export function inside(p: Point[], q: Point, margin: number) {
  return p.every(([x, z], i) => {
    const [a, b] = p[(i + 1) % p.length]
    return (q[0] - x) * (z - b) + (q[1] - z) * (a - x) <= -margin * Math.hypot(a - x, b - z)
  })
}

function targets(b: House, t: Berth) {
  const { x, z, c, s, a, r } = t
  const paths: { point: Point; cost: number }[] = []
  function add(u: number, v: number, cost: number) {
    const point: Point = [x + c * u + s * v, z - s * u + c * v]
    if (inside(b.outline, point, 1.312)) paths.push({ point, cost })
  }
  // Work from the long inboard aisle first. Around a skewed or corner
  // tenancy, the usable route may instead arrive at an end of the room.
  for (const q of [0, -0.4, 0.4, -0.815, 0.815]) add(q * a, -r - 0.904, Math.abs(q) * 2)
  for (const side of [-1, 1]) for (const v of [-r, 0, r * 0.764]) add(side * (a + 0.904), v, 1.58)
  return paths
}

function survey(deck: House, houses: House[], placed: Gate[]) {
  const uses = tenants(deck)
  if (!uses) return
  const level = deck.hi
  const rooms = terraces(deck).slice(0, uses.length)
  const upper = houses.filter((b) => b.lo < level + 3.38 && b.hi > level)
  const blocks = upper.map((b) => b.outline).concat(rooms.map(corners))
  const choices: { gate: Gate; cost: number; door: Point }[][] = rooms.map(() => [])
  const approaches = rooms.map((r) => targets(deck, r))
  for (const b of upper) {
    if (b.lo !== level) continue
    for (let i = 0; i < b.outline.length; i++) {
      const e = wall(b, i)
      const { a, c, z, low, high, pitch, bays, riser } = frame(e)
      const width = (c - a) / bays
      const head = Math.min(level + 3.36, high - 0.041, low + pitch - 0.43)
      const half = Math.min(width * 0.5 - 0.239, 1.964)
      if (half < 1.239 || z > -0.51 || head < level + 2.91) continue
      const at = (u: number, v: number): Point => [
        e.x + e.cos * u + e.sin * v,
        e.z - e.sin * u + e.cos * v,
      ]
      for (let j = 0; j < bays; j++) {
        const x = a + (j + 0.5) * width
        if (riser && Math.abs(x - riser.x) < half + riser.belt * 0.5 + 0.09) continue
        const l = x - half - 0.044,
          r = x + half + 0.044
        const pad = [at(l, apron), at(r, apron), at(r, 0), at(l, 0)]
        if (!pad.every((p) => inside(deck.outline, p, 0.816))) continue
        if (
          blocks.some(
            (p) =>
              p !== b.outline &&
              (inside(p, pad[0], 0) ||
                inside(pad, p[0], 0) ||
                pad.some((q, i) => cuts(p, q, pad[(i + 1) % 4], 0.037))),
          )
        )
          continue
        const door = at(x, 0),
          landing = at(x, 1.064)
        if (!inside(deck.outline, landing, 1.32)) continue
        for (let k = 0; k < rooms.length; k++) {
          const lot = rooms[k]
          const bearing = 1 - e.sin * lot.s - e.cos * lot.c
          let best = Infinity
          let target: Point | undefined
          for (const { point, cost } of approaches[k]) {
            const distance = Math.hypot(point[0] - landing[0], point[1] - landing[1])
            if (distance + cost >= best || blocks.some((p) => cuts(p, landing, point, radius))) continue
            target = point
            best = distance + cost
          }
          if (target)
            choices[k].push({
              gate: {
                level,
                host: b.index,
                edge: i,
                terrace: deck.index,
                room: k,
                code: uses[k],
                x,
                half,
                head,
                from: landing,
                to: target,
              },
              cost: best + bearing * 4.3 + (b.bridge ? 0.8 : 0),
              door,
            })
        }
      }
    }
  }
  // Give a narrow court or an awkwardly clipped corner first choice. An
  // end wall shared by two terraces may have more than one entrance.
  const used: Point[] = []
  for (const aisle of choices.sort((a, b) => a.length - b.length)) {
    const option = aisle
      .sort((a, b) => a.cost - b.cost)
      .find(({ door }) => used.every(([x, z]) => Math.hypot(x - door[0], z - door[1]) > 5.8))
    if (!option) continue
    placed.push(option.gate)
    used.push(option.door)
  }
}

const known = new WeakMap<Plan, Map<string, Gate[]>>()
export function entrances(d: District) {
  const { plan } = d
  const key = d.ice ? 'ice' : d.dry ? 'dust' : 'temperate'
  let types = known.get(plan)
  if (!types) known.set(plan, (types = new Map()))
  const existing = types.get(key)
  if (existing) return existing
  const houses = plan.houses.map((row, index) => house(d, row, index))
  const placed: Gate[] = []
  for (const b of houses) survey(b, houses, placed)
  types.set(key, placed)
  return placed
}

export function gates(e: Wall) {
  return e.b.lo === 0
    ? []
    : entrances(e.d)
        .filter((g) => g.host === e.b.index && g.edge === e.i)
        .sort((a, b) => a.x - b.x)
}

// Survey coordinates use the same XZ frame as the podium outline, before
// the street bends. The threshold occupies the first part of the walk.
export function routes(b: House) {
  if (!tenants(b)) return []
  return entrances(b.d)
    .filter((g) => g.terrace === b.index)
    .map(({ from: start, to: end, room, code }) => {
      const x = end[0] - start[0],
        z = end[1] - start[1]
      const length = Math.hypot(x, z)
      const heading: Point = length > 0 ? [x / length, z / length] : [0, 0]
      return { start, end, width: radius * 2, heading, room, code }
    })
}
