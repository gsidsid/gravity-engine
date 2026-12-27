import { type House, length, signs, install, down } from './district'
import { rim } from '../roofline/rim'
import { skyline } from '../roofline/program'
import { setback } from '../roofline/setback/index'
import { crossingRoof } from '../roofline/ties/index'

// Intersection of inward half-planes in the local orientation of the
// long edge. The four corners of the roof cabin share a single scale.
export function lot(b: House) {
  const p = b.outline
  let index = 0,
    run = 0,
    x = 0,
    z = 0
  for (let i = 0; i < p.length; i++) {
    const w = length(p[i], p[(i + 1) % p.length])
    if (w > run) {
      run = w
      index = i
    }
    x += p[i][0] / p.length
    z += p[i][1] / p.length
  }
  const a = p[index],
    q = p[(index + 1) % p.length]
  const c = (q[0] - a[0]) / run,
    s = (a[1] - q[1]) / run
  const wide = Math.min(32.21, run * 0.391),
    deep = Math.min(8.121, wide * 0.529)
  const adjoining = b.d.plan.houses.filter(([, lo, hi], i) => i !== b.index && lo <= b.hi && hi > b.top)
  const fit = (u: number, v: number) => {
    const cx = x + u * c + v * s,
      cz = z - u * s + v * c
    let factor = 1
    for (let i = 0; i < p.length; i++) {
      const a = p[i],
        q = p[(i + 1) % p.length]
      const l = length(a, q)
      const nx = (a[1] - q[1]) / l,
        nz = (q[0] - a[0]) / l
      const margin = nx * (a[0] - cx) + nz * (a[1] - cz) - 1.831
      const reach = Math.abs(nx * c - nz * s) * wide + Math.abs(nx * s + nz * c) * deep
      factor = Math.min(factor, margin / reach)
    }
    // Exclude the neighbouring walls and the underside of overhead
    // galleries. Either the cabin or the neighbour supplies a separating
    // edge. Keep a half metre aside at the chosen boundary for flashing.
    for (const [, , , outline] of adjoining) {
      let room = -Infinity,
        minU = Infinity,
        minV = Infinity,
        maxU = -Infinity,
        maxV = -Infinity
      for (let i = 0; i < outline.length; i++) {
        const a = outline[i],
          q = outline[(i + 1) % outline.length]
        const l = length(a, q)
        const nx = (a[1] - q[1]) / l,
          nz = (q[0] - a[0]) / l
        const margin = nx * (cx - a[0]) + nz * (cz - a[1]) - 0.526
        const reach = Math.abs(nx * c - nz * s) * wide + Math.abs(nx * s + nz * c) * deep
        const u = c * (a[0] - cx) - s * (a[1] - cz),
          v = s * (a[0] - cx) + c * (a[1] - cz)
        minU = Math.min(minU, u)
        maxU = Math.max(maxU, u)
        minV = Math.min(minV, v)
        maxV = Math.max(maxV, v)
        room = Math.max(room, margin / reach)
      }
      room = Math.max(
        room,
        (Math.max(minU, -maxU) - 0.526) / wide,
        (Math.max(minV, -maxV) - 0.526) / deep,
      )
      factor = Math.min(factor, room)
    }
    return { x: cx, z: cz, w: factor * wide, r: factor * deep, c, s, factor }
  }
  let chosen = fit(0, 0)
  for (const side of signs) {
    for (const f of [fit(0, side * 1.761), fit(side * run * 0.153, 0)])
      if (f.factor > chosen.factor) chosen = f
  }
  if (chosen.factor < 0.747)
    for (const [u, v] of p) {
      const dx = u - x,
        dz = v - z
      for (const f of [0.34, 0.57]) {
        const a = fit(f * (dx * c - dz * s), f * (dx * s + dz * c))
        if (a.factor > chosen.factor) chosen = a
      }
    }
  return chosen
}

export function roof(b: House) {
  const { d } = b
  if (b.bridge) crossingRoof(b)
  else rim(b)
  if (b.lo) d.t.face(b.points(b.lo), d.iron, down)
  if (!b.open) {
    if (!b.bridge) setback(b)
    return
  }
  const q = lot(b)
  if (q.w < 3.01 || q.r < 1.381) return
  install(d, q.x, q.z, q.c, q.s, () => skyline(b, q.w, q.r))
}
