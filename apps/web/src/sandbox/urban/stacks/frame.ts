import { section } from './windows'
import { type PlanPoint, mitredPlan, shoulderNormals } from '../../citykit/stackskin/returns'
import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import type { V } from '../../vessel/geometry'
import { stock } from '../terminal/profiles'
import { roofPlan } from '../roofs'
import sizes from '../stacks.json' with { type: 'json' }
import { plans, type Mass } from './plans'

export const down: V = [0, -1, 0]
const slate = metal.grit(0x565e5a)
export function address(g: Works, theme: PortTheme, index: number, lod: number) {
  const [u, v, height] = sizes[index]
  const plan = plans[index]
  const { masses, hand } = plan
  const p = stock[theme],
    ice = theme === 'ice',
    copper = theme === 'badlands'
  const rock = metal.grit(ice ? 0xb7bbbe : copper ? 0x92705b : 0xb0b0a3)
  const cheek = metal.grit(ice ? 0x7c898c : copper ? 0x705446 : 0x768181)
  const deck = ice ? metal.grit(0x78868d) : copper ? metal.grit(0x755343) : slate
  const eaves = metal.carbon(ice ? 0x3d434c : copper ? 0x483534 : 0x343e40)
  const accent = copper ? metal.amber(0xb87333) : ice ? metal.enamel(0x9c5630) : metal.enamel(0x416e62)
  const chalk = ice ? metal.grit(0xd0ceca) : copper ? metal.grit(0xb79368) : metal.ceramic(0xdbd9ca)
  const paper = metal.optic(ice ? 0xf2bc79 : copper ? 0xffa35c : 0x8ecdd1)
  const style = section(theme, plan.name)
  // The opening shader reads paint as the slab behind the light, including
  // at subpixel scale. Give the residential ribbon a weathered zinc reveal.
  if (style.walk) style.frame = ice ? 0x929ea9 : copper ? 0x92746a : 0x83918b
  return {
    g,
    p,
    theme,
    index,
    u,
    v,
    height,
    plan,
    style,
    masses,
    hand,
    ice,
    copper,
    lod,
    fine: lod === 2,
    rock,
    cheek,
    deck,
    eaves,
    accent,
    chalk,
    paper,
    base: masses[0][1],
  }
}
export type Address = ReturnType<typeof address>
export type { PlanPoint }
// A load path has one surveyed footprint from its seat to its coping.
export function bounds(m: Mass, _y: number, _head?: number): [number, number, number, number] {
  return [m[3], m[4], m[5], m[6]]
}

export function block(site: Address, m: Mass) {
  const [use, lo, top, l, r, b, f] = m
  const shaft = use === 'shaft',
    housing = use === 'homes',
    garden = use === 'garden',
    work = use === 'mill',
    publicHall = use === 'market' || use === 'civic'
  const hand = site.hand * (housing || publicHall ? 1 : -1)
  const cut = Math.min(
    (r - l) * 0.231,
    (f - b) * 0.316,
    shaft ? 1.15 : work ? 1.38 : publicHall ? 1.725 : garden ? 1.431 : 1.612,
  )
  const crown = top === site.height
  const free = Math.min((top - lo) * 0.154, crown ? 4.973 : 2.139)
  const head = top - (crown ? free : 0)
  const box = bounds(m, head)
  const scale = (box[1] - box[0]) / (r - l)
  let limit = Infinity
  // Keep the entire pad with its maintenance space. At the parapet the
  // 630 mm offset projects to sqrt(2) times that along x+z. Reserve an
  // extra 65 mm for the small edge break on the folded plate.
  for (const [x, z, y, u, v, turn] of roofPlan(52 + site.index)) {
    if (Math.abs(y - head) > 0.001) continue
    const dx = (turn % 2 ? v : u) + 0.102,
      dz = (turn % 2 ? u : v) + 0.102
    for (const side of [-1, 1]) {
      const left = (side < 0 ? x - box[0] : box[1] - x) - dx
      const near = (side * hand < 0 ? box[3] - z : z - box[2]) - dz
      if (left > 0 && near > 0) limit = Math.min(limit, (left + near - 0.63 * Math.SQRT2 - 0.065) / scale)
    }
  }
  // Ice uses deep insulated returns. A hot wing has a longer clipped
  // ceramic shield, and alpine rain leaders sit in a narrower chase.
  const reach = Math.min(
    limit,
    cut,
    (r - l) * 0.163,
    (f - b) * 0.226,
    site.ice
      ? publicHall || garden ? 2.71 : shaft ? 1.823 : 2.228
      : site.copper
        ? publicHall || garden ? 3.163 : shaft ? 1.781 : 2.347
        : publicHall ? 2.173 : work || shaft ? 1.304 : 1.684,
  )
  const mitre = { reach, lip: site.fine ? 0.048 : 0 }
  const ring = (y: number, offset = 0): PlanPoint[] => {
    const [a, c, d, e] = bounds(m, y, head)
    const k = (cut * (c - a)) / (r - l) - offset * (2 - Math.SQRT2)
    const w = a + offset,
      x = c - offset,
      z = d + offset,
      v = e - offset
    const points: PlanPoint[] = hand > 0
      ? [
          [w, v],
          [x - k, v],
          [x, v - k],
          [x, z],
          [w + k, z],
          [w, z + k],
        ]
      : [
          [w + k, v],
          [x, v],
          [x, z + k],
          [x - k, z],
          [w, z],
          [w, v - k],
        ]
    return mitredPlan(points, mitre, (c - a) / (r - l), offset)
  }
  const at = (y: number, offset = 0): V[] => ring(y, offset).map(([x, z]): V => [x, y, z])
  return {
    site,
    m,
    use,
    lo,
    top,
    head,
    free,
    crown,
    hand,
    cut,
    mitre,
    ring,
    at,
    shaft,
    housing,
    garden,
    work,
    publicHall,
  }
}
export type Block = ReturnType<typeof block>

// Metric face coordinates. The pier can lean out in elevation without
// widening a pane or tilting the sill to follow the top edge.
export function face(b: Block, a: PlanPoint, c: PlanPoint, A: PlanPoint, C: PlanPoint) {
  const { head, lo, site } = b
  const run = c[0] - a[0],
    rise = c[1] - a[1],
    span = Math.hypot(run, rise)
  const u = run / span,
    v = rise / span
  const normal: V = [-v, 0, u],
    right: V = [u, 0, v]
  const l = (A[0] - a[0]) * u + (A[1] - a[1]) * v
  const r = (C[0] - a[0]) * u + (C[1] - a[1]) * v
  const lean = ((A[1] - a[1]) * u - (A[0] - a[0]) * v) / (head - lo)
  const point = (x: number, y: number, d = 0): V => {
    const z = d - lean * (y - lo)
    return [a[0] + u * x + v * z, y, a[1] + v * x - u * z]
  }
  const quad = (a: number, c: number, y: number, h: number, d = 0) => [
    point(a, h, d),
    point(c, h, d),
    point(c, y, d),
    point(a, y, d),
  ]
  const skin = [point(l, head), point(r, head), point(span, lo), point(0, lo)]
  const shoulder = shoulderNormals(a, c, A, C, head - lo)
  const cut = run !== 0 && rise !== 0
  const front = !cut && u > 0,
    back = !cut && u < 0
  const setback = cut
    ? 0
    : Math.min(run ? site.v - u * a[1] : site.u + v * a[0], run ? site.v - u * A[1] : site.u + v * A[0])
  return { b, site, point, quad, skin, normal, right, span, l, r, lo, head, shoulder, cut, front, back, setback }
}
export type Wall = ReturnType<typeof face>
