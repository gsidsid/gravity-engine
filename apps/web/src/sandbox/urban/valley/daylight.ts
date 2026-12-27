import { type Coating, type V, Y, sub } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { rebate, louvers, panel } from '../stacks/rebates'
import type { Site } from './frame'

type Bay = [V, V, V, V]
const copper = metal.turned(0x946b4c)
const rubber = metal.elastic(0x222c2c)

// Each hot hall has two separate low smoke hatches. On a glassworks
// the second opening is the insulated edge of the vault. The narrow
// central rail is continuous between sections, including through bends.
export function daylight(b: Site, q: Bay, roof: Coating, curved: boolean) {
  const { p, t, dry, ice, mid, fine, zinc, rail } = b
  const w = q[1][0] - q[0][0]
  const d = Math.min(q[3][2] - q[0][2], q[2][2] - q[1][2])
  if (!mid || w < 3.37 || d < 14.4 || w * d < 103) {
    t.face(q, roof, Y)
    return
  }
  const glass = roof === p.glass
  const service = roof === zinc || roof === p.rib
  const pitch = curved && d > 33 ? (ice ? 3 : 4) : d > 32 ? 3 : d > 17 ? 2 : 1
  const depth = Math.min(1.492, d * 0.0391)
  const weather = ice ? p.shell : dry ? b.retaining : p.flank
  // The crown remains unbroken for end flashings and the main ribs.
  const inset = Math.min(0.149, (curved ? 0.846 : 1.613) / w)
  const at = rebate(
    t,
    q,
    [glass ? zinc : roof, roof, service ? p.rib : roof, roof],
    p.frame,
    depth,
    inset,
    1 - inset,
    service ? 0.188 : 0.133,
    glass ? 0.826 : dry ? 0.683 : 0.754,
  )
  const n = glass ? 2 : pitch
  const opening = glass ? (ice ? b.brick : zinc) : dry && service ? b.brick : p.glass
  if (service) {
    // Sight lines to the extractors are cut below the service shoulder.
    // On the yard side the last section carries the drainage catch.
    const cut = 0.233
    const where = (x: number, z: number, h = 0) => at(x, cut + z * (1 - cut), h)
    louvers(t, where, depth, n, ice, opening, weather)
    t.face(panel(at, 0, 1, 0, cut, depth), rubber, Y)
    const grates = fine ? 7 : 3
    for (let i = 0; i < grates; i++) {
      const r = ((i + 0.061) * cut) / grates
      t.face(panel(at, 0, 1, r, r + (cut * 0.668) / grates, depth * 0.272, depth * 0.744), rail, Y)
    }
  } else {
    louvers(t, at, depth, n, ice || glass, opening, weather)
  }
  // A structural ridge at either side of a broad opening. Never close
  // the highest gable or flatten the curved profile across a joint.
  const bays = Math.min(fine ? 13 : 5, Math.max(1, Math.ceil(w / (fine ? 5.81 : 12.57))))
  const shade = ice ? p.shell : glass ? p.frame : dry ? copper : b.zinc
  const spacing = Math.min(0.077, (glass ? 0.29 : 0.494) / w)
  for (let i = 1; i < bays; i++) {
    const x = i / bays
    t.face(panel(at, x - spacing, x + spacing, 0, 1, 0.068), shade, Y)
    if (!fine) continue
    for (const s of [-1, 1]) {
      const e = x + spacing * s
      t.face([at(e, 0, 0.066), at(e, 1, 0.066), at(e, 1, depth), at(e, 0, depth)], p.frame, [s, 0, 0])
    }
    if (i % 3 === 1) t.beam(b.rail, at(x, 0.091, 0.118), at(x, 0.936, 0.118), 0.184, 0.198)
  }
  if (!fine) return
  const count = Math.max(1, Math.min(4, Math.ceil(w / 15)))
  // Repair walks follow the exact longitudinal fall. Uprights remain
  // tucked into the trough below the top of the waterproof membrane.
  const front = glass ? 0.913 : 0.968
  for (const v of [front, front - 0.047]) {
    t.pipe(rail, at(0, v, 0.139), at(1, v, 0.139), 0.069, 6)
  }
  for (let k = 0; k <= count; k++) {
    const u = (k + 0.038) / (count + 0.076)
    t.beam(p.frame, at(u, front - 0.052, 0.209), at(u, front - 0.052, depth + 0.017), 0.112, 0.144)
    t.beam(p.rib, at(u, front - 0.076, 0.216), at(u, front + 0.016, 0.216), 0.156, 0.194)
    if (k === 0 && w > 10) {
      t.beam(
        service ? b.fire : b.lamp,
        at(u, front - 0.019, 0.111),
        at(u + 1.537 / w, front - 0.019, 0.111),
        0.075,
        0.133,
      )
    }
  }
}

// Access to lift machinery atop the flat battered return towers. The
// exposed weather strip is left solid on both sides for the process pipes.
export function skylight(b: Site, q: Bay, roof: Coating) {
  const { p, t, mid, fine } = b
  const w = Math.hypot(...sub(q[1], q[0]))
  const d = Math.hypot(...sub(q[2], q[1]))
  if (!mid || w < 13 || d < 14 || roof === p.dark) {
    t.face(q, roof, Y)
    return
  }
  const at = rebate(t, q, [roof, p.rib, roof, b.zinc], p.frame, 0.712, 0.143, 0.791, 0.221, 0.786)
  louvers(t, at, 0.712, b.ice ? 2 : 3, b.ice, p.glass, b.zinc)
  for (let i = 1; i <= 3; i++) {
    const u = 0.25 * i
    t.face(panel(at, u - 0.012, u + 0.012, 0, 1, 0.064), b.ice ? p.shell : b.rail, Y)
    if (fine) t.beam(p.frame, at(u, 0, 0.191), at(u, 1, 0.191), 0.319, 0.263)
  }
}
