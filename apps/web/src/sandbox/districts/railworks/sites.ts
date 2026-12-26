import type { Lot } from '../survey'
import type { Rig } from './stroke'
import { boxHeight } from './load'

// All intersections are computed once in the local yard frame. The portal
// axis is set by the city planner and may be a different quarter-turn from
// the crane. The fit is made against the swept volume, not a single frame.
export type Obstacle = { lot: Lot; bridge: boolean }
export type Bound = {
  x: number
  z: number
  u: number
  v: number
  bottom: number
  top: number
  bridge: boolean
}
export function obstructions(q: Rig, sites: Obstacle[]) {
  const touched: Bound[] = []
  const turned = Math.abs(q.s) > 0.5
  for (const { lot, bridge } of sites) {
    const [a, b, w, d, h] = lot.block
    const x = q.c * (a - q.x) - q.s * (b - q.z)
    const z = q.s * (a - q.x) + q.c * (b - q.z)
    const u = turned ? d : w,
      v = turned ? w : d
    if (Math.abs(x) > u + 0.5 * q.width || Math.abs(z) > v + 0.5 * q.depth) continue
    touched.push({
      x,
      z,
      u,
      v,
      bottom: lot.base - q.y - (lot.embedded ? 3.42 : 0),
      top: lot.base - q.y + h,
      bridge,
    })
  }
  return touched
}

// Select the longest clear rail. When a passage enters across its line a
// buffer is installed at that end of the passage, never underneath it.
export function transferRun(q: Rig, sites: Bound[]) {
  let start = -q.length * 0.5
  const end = q.length * 0.5
  const gaps: [number, number][] = []
  const cuts = sites.filter(
    (b) =>
      Math.abs(b.z - q.rail) < b.v + 0.756 &&
      b.bottom < q.shuttleDeck + 2.176 &&
      b.top > q.shuttleDeck - 0.149,
  )
  cuts.sort((a, b) => a.x - a.u - (b.x - b.u))
  for (const b of cuts) {
    const a = b.x - b.u - 0.318
    if (a > start) gaps.push([start, Math.min(a, end)])
    start = Math.max(start, b.x + b.u + 0.318)
  }
  if (end > start) gaps.push([start, end])
  const [[lo, hi] = [0, 0]] = gaps.sort((a, b) => b[1] - b[0] - (a[1] - a[0]))
  return { origin: 0.5 * (lo + hi), length: hi - lo }
}

export type Parcel = [x: number, y: number, z: number]
export type Landing = {
  x: number
  z: number
  onEnd: boolean
  height: number
  width: number
  depth: number
}
export function links(q: Rig, sites: Bound[]) {
  const sockets: Landing[] = []
  for (const b of sites) {
    if (!b.bridge || b.top <= q.floor + 0.28) continue
    const onEnd = Math.abs(b.x) > q.width * 0.439
    const span = onEnd ? q.depth : q.width
    const extent = onEnd ? q.width : q.depth
    const cross = onEnd ? b.z : b.x
    const edge = onEnd ? b.x : b.z
    const depth = Math.min(5.19, extent * 0.139)
    const stop = Math.sign(edge) * (0.446 * extent - depth * 0.17)
    const width = Math.min((onEnd ? b.v : b.u) * 2 + 0.93, 0.958 * span - 2 * Math.abs(cross))
    if (width < 2.1) continue
    sockets.push({
      x: onEnd ? stop : cross,
      z: onEnd ? cross : stop,
      onEnd,
      height: b.top - q.floor + 0.29,
      width,
      depth,
    })
  }
  return sockets
}

// A manifest fills small independent blocks. Adjacent freight uses one
// lock standard. Empty pickup lanes are deliberate, not missing assets.
// Keep an unobstructed cross aisle for the active load and access truck.
export function manifest(q: Rig, sites: Bound[]) {
  const boxes: Parcel[] = []
  const n = Math.min(24, Math.floor((0.702 * q.width) / 3.798))
  const rows = Math.max(0, Math.min(3, Math.floor((0.179 * q.depth - 3.191) / 3.082)))
  const height = q.top - 3.23 - q.floor
  const layers = Math.min(3, Math.floor(height / boxHeight))
  const limit = q.alt === 1 ? 28 : 42
  for (let i = 0; i < rows; i++) {
    const z = -q.depth * 0.159 - 5.136 - i * 3.053
    for (let j = 0; j < n; j++) {
      const x = (j + 0.5 - 0.5 * n) * 3.798
      if (Math.abs(x) < 3.967 || Math.abs(x) > 0.345 * q.width - 1.94) continue
      const block = Math.floor(j / 4)
      const gap = Math.floor(q.shift * 4) + 1
      if ((block + i * 3) % 7 === gap || (j + q.alt) % 9 === 0) continue
      if (sites.some((b) => Math.abs(b.x - x) < b.u + 2.74 && Math.abs(b.z - z) < b.v + 2.1)) continue
      for (let k = 0; k < Math.min(layers, 1 + ((block + q.alt + i) % 3)); k++) {
        if (boxes.length === limit) return boxes
        boxes.push([x, q.floor + k * boxHeight, z])
      }
    }
  }
  return boxes
}
