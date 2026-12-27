import type { V, Coating } from '../../../../vessel/geometry'
import { add, sub, mul, unit, cross, dot, along, tau } from '../../../../vessel/geometry'
import type { Works } from '../../../../port/kit'
import type { PortTheme } from '../../../../berths/reserve'
import { noise } from '../../../../citykit/civic/wear'
import { tint } from '../../../../citykit/civic/joinery'

const oak = { alpine: 0x504139, badlands: 0x755640, ice: 0x4c403d }
const colour = {
  alpine: [0x1d3025, 0x2f462a, 0x435830, 0x556632, 0x71793b, 0x8b8846],
  badlands: [0x34372a, 0x3d4927, 0x595f37, 0x707244, 0x85834a, 0x938855],
  ice: [0x182926, 0x223732, 0x2d493e, 0x3c5b4c, 0x54715a, 0x698574],
}

// Two skins share their rim, but the normal and the cuticle are different
// on each side of the stalk. The bend in the lamina catches the sky.
export function branchlet(
  w: Works,
  theme: PortTheme,
  start: V,
  tip: V,
  halfWidth: number,
  roll: number,
  level: number,
  bend: number,
  sedge = false,
) {
  const g = w.g
  const [axis, up, right] = along(start, tip)
  const side = add(mul(up, Math.sin(roll)), mul(right, Math.cos(roll)))
  const normal = cross(side, axis)
  const paint = colour[theme][level]
  const x0 = (theme === 'ice' ? 12 : theme === 'badlands' ? 10 : 8) + (sedge ? 6 : 0)
  const base = g.pos.length / 3
  const count = bend ? 2 : 1
  const run = sub(tip, start)
  const distance = Math.hypot(...run)
  for (let row = 0; row <= count; row++) {
    const t = row / count
    const centre = add(add(start, mul(run, t)), mul(normal, 4 * bend * t * (1 - t)))
    const curve = (-4 * bend * (1 - 2 * t)) / distance
    for (const hand of [-1, 1]) {
      const p = add(centre, mul(side, halfWidth * hand))
      const n = unit(add(add(normal, mul(axis, curve)), mul(side, hand * 0.28)))
      const coat: Coating = [paint, 0.535, 74]
      g.vertex(p, n, tint(coat, 0.72 + 0.34 * t), -x0 - (hand + 1) * 0.5, -60 - t)
      g.vertex(p, mul(n, -1), tint(coat, 0.66 + 0.32 * t), -x0 - (hand + 1) * 0.5, -60 - t)
    }
    if (!row) continue
    const k = base + 4 * (row - 1)
    g.idx.push(k, k + 4, k + 2, k + 2, k + 4, k + 6, k + 1, k + 3, k + 5, k + 3, k + 7, k + 5)
  }
}

// A transported cross section follows the curved centreline. Lay bark
// out along the actual arc of the branch. A circular seam is hidden on
// the underside. The first metre contains deep, tapering root flutes.
export function limb(
  w: Works,
  theme: PortTheme,
  path: V[],
  radii: number[],
  sides: number,
  seed: number,
) {
  const g = w.g
  const rows: { p: V; r: number; d: number }[] = []
  const steps = sides > 12 ? 6 : 3
  let d = 0
  for (let j = 1; j < path.length; j++) {
    const a = path[Math.max(0, j - 2)],
      b = path[j - 1],
      c = path[j],
      e = path[Math.min(j + 1, path.length - 1)]
    for (let i = 0; i < steps; i++) {
      const t = i / steps
      const p = add(
        add(b, mul(sub(c, b), t * t * (3 - 2 * t))),
        add(mul(sub(c, a), 0.4 * t * (1 - t) ** 2), mul(sub(e, b), -0.4 * t * t * (1 - t))),
      )
      if (rows.length) d += Math.hypot(...sub(p, rows[rows.length - 1].p))
      rows.push({ p, r: radii[j - 1] * (1 - t) + radii[j] * t, d })
    }
  }
  const last = path[path.length - 1]
  rows.push({
    p: last,
    r: radii[radii.length - 1],
    d: d + Math.hypot(...sub(last, rows[rows.length - 1].p)),
  })
  let vertical: V = [0, 1, 0]
  const coat: Coating = [oak[theme], 0.564, 74]
  const root: V[] = [],
    top: V[] = []
  for (const [i, { p, r, d }] of rows.entries()) {
    const axis = unit(sub(rows[Math.min(i + 1, rows.length - 1)].p, rows[Math.max(0, i - 1)].p))
    if (i === 0 && Math.abs(dot(axis, vertical)) > 0.945) vertical = [0, 0, 1]
    const across = unit(cross(axis, vertical))
    vertical = cross(across, axis)
    for (let j = 0; j <= sides; j++) {
      const a = (j * tau) / sides + 0.17 * Math.sin(0.74 * d + seed)
      const out = add(mul(vertical, Math.cos(a)), mul(across, Math.sin(a)))
      const around = add(mul(vertical, -Math.sin(a)), mul(across, Math.cos(a)))
      const flute = Math.sin(9 * a + seed + 0.44 * d)
      const knot = Math.sin(4 * a + 0.92 * d)
      const shell = r * (1 + 0.064 * knot + 0.067 * flute + 0.036 * noise(seed + 47 * (j % sides) + i))
      const point = add(p, mul(out, shell))
      if (j < sides) {
        if (!i) root.push(point)
        if (i === rows.length - 1) top.push(point)
      }
      const n = unit(add(out, mul(around, -0.217 * Math.cos(9 * a + seed + 0.44 * d))))
      const id = g.vertex(
        point,
        n,
        tint(coat, 1 + 0.12 * flute + 0.079 * knot),
        -20 - radii[1] * a - 0.016 * seed,
        -68 - d,
      )
      if (j && i) {
        const prev = id - sides - 1
        g.idx.push(prev - 1, id - 1, prev, prev, id - 1, id)
      }
    }
  }
  // The parent and child branch meet at the centre of each terminal.
  // Cap the cut ends as they can be visible from a rooftop.
  g.face(root, coat, unit(sub(rows[0].p, rows[1].p)))
  const lastRow = rows.length - 1
  g.face(top, coat, unit(sub(last, rows[lastRow - 1].p)))
}
