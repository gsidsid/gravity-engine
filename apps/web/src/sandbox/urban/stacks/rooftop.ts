import { type V, type Coating, type Axes, X, Y, Z, mul } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import type { Block } from './frame'

type Use = 'steps' | 'cable' | 'northlight' | 'glass' | 'loggia' | 'pool' | 'cooling'
type Terrace = [purpose: Use, left: number, right: number, back: number, front: number]

// The lease is tied to a level terrace on a specific wing. Each rectangle
// is inside its parapet, outside the next floor and clear of the surveyed
// equipment approaches. Two wings can terminate at the same level.
const schedule: Record<string, Partial<Record<number, Terrace>>> = {
  Sluice: {
    91: ['steps', 27.1, 33.15, -9.5, -4.25],
  },
  Registry: {
    182: ['cable', 38.5, 43.5, -10, 4.25],
    168: ['steps', -46.75, -41, 1.5, 8.5],
    188: ['loggia', -31, -24.25, -9.5, 9.5],
  },
  'Shuttle Loom': {
    144: ['northlight', 20.5, 35.55, -10.75, 8.5],
    148: ['cooling', -39.2, -29.25, -10.75, 10.75],
  },
  'Foundry Walk': {
    142: ['northlight', -60.5, -29.5, -11.75, 7.25],
    269: ['cooling', 48.5, 62.25, -9.5, 12.25],
    234: ['loggia', -18.25, -11.5, -12, 2.84],
  },
  'Print Court': {
    127: ['steps', 30, 36.75, -8.5, -2.5],
    69: ['cable', 29.5, 37, 13.5, 16.25],
    97: ['glass', -36.25, -22.75, -15.25, 8.5],
  },
  Commons: {
    105: ['steps', -56.25, -50.5, 1.25, 7.75],
    178: ['glass', -41.25, -20.25, -13.75, 14.25],
    169: ['loggia', 41.75, 54.5, -13.25, 0.75],
  },
  Gantry: {
    285: ['cooling', -71.5, -56, -12.5, 12.5],
    204: ['steps', 24.75, 32.75, -9.25, -4.5],
    229: ['glass', 39.5, 69.25, -13.5, 7.75],
  },
  Beryl: {
    182: ['northlight', -41.5, -16.75, -3.5, 8.5],
    218: ['cooling', 33, 43.25, -11, 14],
  },
  Embassy: {
    81: ['steps', -61.75, -55.5, -7.25, -0.5],
    136: ['pool', -49.25, -22.75, -15, 13.25],
    161: ['northlight', -8.5, 5.5, -12, 13],
  },
  'Nine Yards': {
    187: ['cable', -75.25, -43.75, 15.5, 18.75],
    237: ['glass', 34.5, 72.25, -14.75, 8.5],
  },
  Lagoon: {
    247: ['loggia', -46.25, -24.5, -6.25, 9.5],
  },
  'Atlas Hall': {
    64: ['northlight', -70, -64.25, -18.75, 11],
    178: ['loggia', 32, 52.75, -12.25, 12.25],
    309: ['cooling', -49.25, -38.5, -14, 14],
  },
  Lighterage: {
    97: ['cooling', 33.75, 51, -15.75, 8],
    179: ['northlight', -44.75, -28.5, -18.5, 5.5],
  },
  Turbine: {
    258: ['northlight', 0.25, 76.75, -13.5, 9.75],
  },
  Bastion: {
    381: ['cooling', 26.75, 54.5, -8, 8],
    339: ['cable', 32.5, 55.25, -18.75, -14.5],
  },
  'High Bank': {
    51: ['loggia', -78.75, -75, -21.25, 12.5],
    251: ['pool', 37.75, 67.75, -13.25, 15.75],
    262: ['northlight', -51.75, -40.25, -12.5, 14.25],
  },
}

export function reservation(b: Block) {
  const terrace = schedule[b.site.plan.name]?.[b.head]
  if (terrace && terrace[1] > b.m[3] && terrace[2] < b.m[4]) return terrace
}

export const sides = [-1, 1]
export const seal = metal.elastic(0x202526)
export const zinc = metal.turned(0x868f8d)
export const wood = metal.grit(0xa57848)
export const charcoal = metal.carbon(0x252e32)
export const amber = metal.optic(0xe2a164)

export function framing(b: Block, [use, l, r, k, f]: Terrace) {
  const { site, head } = b,
    { g, fine, p, ice, copper } = site,
    t = g.g
  const turn = f - k > r - l
  const axes: Axes = turn ? [Z, Y, [-1, 0, 0]] : [X, Y, Z]
  const u = axes[0],
    v = axes[2]
  const a = Math.max(r - l, f - k) * 0.5,
    d = Math.min(r - l, f - k) * 0.5
  const at = (x: number, y: number, z: number): V => [
    (l + r) * 0.5 + x * u[0] + z * v[0],
    head + y,
    (k + f) * 0.5 + x * u[2] + z * v[2],
  ]
  const box = (m: Coating, x: number, y: number, z: number, w: number, h: number, b: number, c = 0) =>
    t.box(m, at(x, y, z), [w, h, b], fine ? c : 0, axes)
  const front = (x: number, y: number, z: number, w: number, h: number): V[] => [
    at(x - w * 0.5, y + h * 0.5, z),
    at(x + w * 0.5, y + h * 0.5, z),
    at(x + w * 0.5, y - h * 0.5, z),
    at(x - w * 0.5, y - h * 0.5, z),
  ]
  const plane = (x: number, y: number, z: number, w: number, h: number): V[] => [
    at(x - w * 0.5, y, z - h * 0.5),
    at(x + w * 0.5, y, z - h * 0.5),
    at(x + w * 0.5, y, z + h * 0.5),
    at(x - w * 0.5, y, z + h * 0.5),
  ]
  // Convex sections traverse the weather surface from back to front.
  // Closed profiles can also be used above a clear span.
  const press = (
    x0: number,
    x1: number,
    section: [depth: number, y: number][],
    skin: Coating[],
    end: Coating,
    closed = false,
  ) => {
    const endAt = (x: number) => section.map(([z, h]) => at(x, h, z))
    const low = endAt(x0),
      high = endAt(x1),
      n = section.length
    t.face(low, end, mul(u, -1))
    t.face(high, end, u)
    for (let i = 0; i < n - (closed ? 0 : 1); i++) {
      const j = (i + 1) % n
      const dz = section[j][0] - section[i][0],
        dy = section[i][1] - section[j][1]
      t.face([low[i], high[i], high[j], low[j]], skin[i % skin.length], [v[0] * dy, dz, v[2] * dy])
    }
  }
  const trim = ice ? p.rib : copper ? metal.turned(0xb07a4b) : wood
  const roof = ice ? site.chalk : copper ? p.flank : p.shell
  const glass = metal.glass(ice ? 0x436064 : copper ? 0x324e56 : 0x356265)
  return { site, g, p, t, a, d, u, v, at, box, front, plane, press, trim, roof, glass, use }
}
export type Rig = ReturnType<typeof framing>
