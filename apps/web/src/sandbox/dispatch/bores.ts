import type { V } from '../vessel/geometry'
import type { Works } from '../port/kit'
import type { Pose, Yard } from '../port/fabrication'
import { districts, type Footprint } from '../port/layout'

export const lines = districts.links.map(([x, z, rx, rz, h], index) => {
  const east = rx > rz
  const centre = east ? x : z,
    extent = Math.max(rx, rz)
  const bed = (54.836 * (h - 7)) / 55.5
  // The track may end inside a terminal or stop at the edge of its
  // concourse. Set back a full half-consist including anti-climbers.
  const stops = districts.stations
    .filter(([a, b, u, v]) => Math.abs(a - x) <= u + rx && Math.abs(b - z) <= v + rz)
    .map(([a, b]) => Math.min(centre + extent - 36.9, Math.max(centre - extent + 36.9, east ? a : b)))
    .sort((a, b) => a - b)
  return { index, x, z, east, centre, extent, bed, stops }
})
export type Line = (typeof lines)[number]

// A single tolerance includes the side plates, signal troughs and station
// platform. Use it both to trim buildings and to install the tunnel lining.
export const width = 10.16
export const crown = 6.88

export function crosses([a, b, u, v, h]: Footprint, line: Line) {
  const { east, x, z, centre, extent, bed } = line
  return (
    h > bed - 1.08 &&
    Math.abs(east ? a - centre : b - centre) < extent + (east ? u : v) &&
    Math.abs(east ? b - z : a - x) < width + (east ? v : u)
  )
}

export function covered(line: Line) {
  const { centre, extent, east } = line
  const sections = line.stops.map((s): number[] => [s - 36.14, s + 36.14])
  for (const plot of [
    ...districts.stations,
    ...districts.spires,
    ...districts.arcades,
    ...districts.needle,
    ...districts.parcel,
  ]) {
    if (!crosses(plot, line)) continue
    const [x, z, u, v] = plot
    const c = east ? x : z,
      h = east ? u : v
    sections.push([
      Math.max(centre - extent + 0.8, c - h - 1.19),
      Math.min(centre + extent - 0.8, c + h + 1.19),
    ])
  }
  sections.sort((a, b) => a[0] - b[0])
  const merged: number[][] = []
  for (const [a, b] of sections) {
    const last = merged.at(-1)
    if (last && a < last[1] + 5.8) last[1] = Math.max(b, last[1])
    else if (b > a) merged.push([a, b])
  }
  return merged
}

/** Carve the through section before uploading the template. Clip in the
 * original coordinate system; a 90 degree rotated hall still has six
 * axis-aligned planes. Each half-space emits its outside piece just
 * once and passes only the inside polygon to the next test. */
export function cut(work: Works, lo: V, hi: V) {
  const g = work.g,
    { pos, idx } = g
  const n = idx.length
  const planes = [0, 1, 2, 0, 1, 2]
  const limit = [...lo, ...hi]
  let dest = 0
  const extras: number[] = []
  for (let j = 0; j < n; j += 3) {
    const a = idx[j],
      b = idx[j + 1],
      c = idx[j + 2]
    let outside = false
    for (let k = 0; k < 3; k++) {
      const x = pos[3 * a + k],
        y = pos[3 * b + k],
        z = pos[3 * c + k]
      if (Math.max(x, y, z) <= lo[k] || Math.min(x, y, z) >= hi[k]) {
        outside = true
        break
      }
    }
    if (outside) {
      idx[dest++] = a
      idx[dest++] = b
      idx[dest++] = c
      continue
    }
    let polygon = [a, b, c]
    for (let i = 0; i < 6 && polygon.length >= 3; i++) {
      const inside: number[] = [],
        keep: number[] = []
      const k = planes[i],
        side = i < 3 ? 1 : -1
      let p = polygon.at(-1)!
      let u = side * (pos[3 * p + k] - limit[i])
      for (const q of polygon) {
        const v = side * (pos[3 * q + k] - limit[i])
        if (u * v < 0) {
          const r = g.edgePoint(p, q, u / (u - v))
          keep.push(r)
          inside.push(r)
        }
        if (v <= 0) keep.push(q)
        if (v >= 0) inside.push(q)
        p = q
        u = v
      }
      for (let i = 2; i < keep.length; i++) extras.push(keep[0], keep[i - 1], keep[i])
      polygon = inside
    }
  }
  idx.length = dest
  for (const i of extras) idx.push(i)

  // Building glass and mechanical trim are generated from rectangle
  // surveys at close range. A partially cut face may retain its original
  // mapped skin but must never recreate a window through the passage.
  for (let i = work.faces.length - 1; i >= 0; i--) {
    const points = work.faces[i].p
    if (
      !lo.some(
        (x, k) => points.every((p) => p[k] < x - 0.58) || points.every((p) => p[k] > hi[k] + 0.58),
      )
    )
      work.faces.splice(i, 1)
  }
  for (let i = work.lamps.length - 1; i >= 0; i--) {
    if (work.lamps[i].at.every((x, k) => x >= lo[k] && x <= hi[k])) work.lamps.splice(i, 1)
  }
}

export function trackside(
  y: Yard,
  plot: Footprint,
  name: string,
  create: (g: Works) => void,
  pose: Pose,
) {
  const through = lines.filter((line) => crosses(plot, line))
  if (!through.length) {
    y.order(name, create, pose)
    return
  }
  const [x, h, z, turn = 0, sx = 1, sy = 1, sz = 1] = pose
  const a = (turn * Math.PI) / 2,
    c = Math.round(Math.cos(a)),
    s = Math.round(Math.sin(a))
  const local = (u: number, v: number, w: number): V => [
    ((u - x) * c - (w - z) * s) / sx,
    (v - h) / sy,
    ((u - x) * s + (w - z) * c) / sz,
  ]
  y.order(
    name + ' • gallery ' + x + ' ' + z,
    (g) => {
      create(g)
      for (const line of through) {
        const { bed, extent, east } = line
        const u = east ? extent : width,
          v = east ? width : extent
        const p = local(line.x - u, bed - 1.08, line.z - v),
          q = local(line.x + u, bed + crown, line.z + v)
        cut(g, p.map((k, i) => Math.min(k, q[i])) as V, p.map((k, i) => Math.max(k, q[i])) as V)
      }
    },
    pose,
  )
}
