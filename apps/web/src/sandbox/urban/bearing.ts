import type { PortTheme } from '../berths/reserve'
import { tile, type Works } from '../port/kit'
import { metal, formedTube, gland } from '../port/metalwork'
import { facade } from '../port/fabrication'
import { label, legend } from '../port/legends'
import { type V, Y } from '../vessel/geometry'
import { core, windows } from '../headhouses/section'
import { stock } from './terminal/profiles'
import type { Eye } from '../metropolis/intercity'
import type { Streets } from './batches'
import type { Capital, Ward } from './chart'
import type { Road } from '../simulation/sites'
import { transferHeads } from './bearing/transfer'
import { occupiedBearing, crosshead, horizonBearing } from './bearing/tower'

export { occupiedBearing }

const sides = [-1, 1]
const seal = metal.elastic(0x1a2125),
  casting = metal.carbon(0x394045),
  steel = metal.satin(0x788180),
  zinc = metal.turned(0x989f9f)
const copper = metal.satin(0xa46e46)

// The placement transform changes height only. All levels carry an
// identical octagonal pier with an embedded foot, an open waist and a
// flared bearing head wholly in the upper five metres.
export function bearing(g: Works, theme: PortTheme, lod: number) {
  const t = g.g,
    p = stock[theme],
    dry = theme === 'badlands',
    cold = theme === 'ice'
  const u = dry ? 5.21 : cold ? 6.07 : 4.81
  const v = dry ? 4.29 : cold ? 5.01 : 4.57
  const section = (y: number, a: number, b: number, k: number): V[] => [
    [-a + k, y, b],
    [a - k, y, b],
    [a, y, b - k],
    [a, y, -b + k],
    [a - k, y, -b],
    [-a + k, y, -b],
    [-a, y, -b + k],
    [-a, y, b - k],
  ]
  const rings = [
    section(-100, 8.94, 8.81, 2.46),
    section(-76, u, v, 1.36),
    section(-5, 7.68, 6.41, 2.07),
    section(0, 15.52, cold ? 14.61 : 12.36, dry ? 5.09 : 3.89),
  ]
  t.face(rings[0], p.dark, [0, -1, 0])
  t.face(rings[3], p.frame, Y)
  for (let j = 1; j < 4; j++) {
    const low = rings[j - 1],
      high = rings[j]
    for (let i = 0; i < 8; i++) {
      const k = (i + 1) % 8
      const m =
        i % 2
          ? j === 3
            ? p.trim
            : p.frame
          : j === 1
            ? p.rib
            : j === 2
              ? i % 4 === 0
                ? p.frame
                : p.shell
              : p.flank
      t.face([low[i], low[k], high[k], high[i]], m, [low[i][0] + low[k][0], 0, low[i][2] + low[k][2]])
    }
  }
  if (lod < 1) return
  // Longitudinal services have shoe plates at both ends, never an
  // unattached pipe running past the capital or into the embankment.
  for (const s of sides) {
    const z = s * 7.39
    for (const y of [-76.6, -12.36]) {
      t.beam(casting, [-3.52, y, 6.31 * s], [3.52, y, 6.31 * s], 4.48, 4.54)
      t.beam(p.trim, [-3.61, y + 0.87, 8.62 * s], [3.61, y + 0.87, 8.62 * s], 1.01, 0.37)
    }
    for (const k of sides) {
      const x = 1.74 * k
      t.turn(
        cold ? p.rib : k < 0 ? copper : steel,
        [x, 0, z],
        [
          [-74.42, 0.98],
          [-14.54, 0.98],
        ],
        lod === 2 ? 13 : 8,
        [Y, [0, 0, 1], [1, 0, 0]],
      )
      t.beam(p.frame, [k * 3.17, -74.61, z], [k * 3.17, -14.36, z], 1.61, 0.71)
      // The angled shoe is seated in the flare. The elastomer pad is
      // flush with the top of the steel, below the road's underside.
      t.beam(casting, [s * 6.19, -4.18, k * 2.29], [s * 13.71, -1.01, k * 2.29], 1.29, 2.34)
      t.beam(seal, [s * 10.69, -0.52, k * 2.29], [s * 14.41, -0.52, k * 2.29], 0.94, 2.53)
    }
    t.beam(p.light, [-2.68, -12.93, s * 8.64], [2.68, -12.93, s * 8.64], 0.21, 0.139)
    if (cold) {
      t.box(p.shell, [0, -44.91, s * 8.538], [6.77, 59.61, 0.54])
      facade(g, tile.vent, [0, -30, s * 8.852], 5.44, 21, 'z', s)
      t.beam(p.trim, [0, -73.71, 8.81 * s], [0, -42.26, 8.81 * s], 0.219, 0.86)
    } else {
      for (const y of [-67, -44, -25])
        t.beam(steel, [-3.51, y, s * 7.02], [3.51, y, s * 7.02], 1.21, 3.61)
      if (dry)
        for (const y of [-23, -21, -19, -17])
          t.beam(p.trim, [-3.42, y, 8.56 * s], [3.42, y, 8.56 * s], 0.74, 0.75)
      else t.beam(p.rib, [-3.21, -67, s * 8.59], [3.21, -44, s * 8.59], 0.76, 0.54)
    }
    // The plinth and the deck are connected by a pair of steel web
    // plates. The inclined returns terminate in the structural envelope.
    t.box(casting, [s * 7.79, -9.19, 0], [1.96, 8.27, 8.29])
    t.box(p.rib, [s * 7.63, -85.91, 0], [2.13, 13.78, 9.44])
    for (const k of sides)
      t.beam(p.flank, [s * 7.7, -79.47, 3.68 * k], [s * 7.7, -12.12, 3.68 * k], 0.62, 0.742)
    // Exposed steel knees carry an independent outer cap beam. The
    // shear blocks touch the column and end inside the leading beam.
    const side = cold ? 12.48 : 10.48
    t.beam(p.frame, [-8.36, -2.68, s * side], [8.36, -2.68, s * side], 1.78, 1.47)
    for (const k of sides) {
      t.beam(p.rib, [k * 5.46, -4.29, s * 4.31], [k * 7.47, -2.91, s * side], 1.01, 1.49)
      t.beam(seal, [k * 7.11, -1.94, s * side], [k * 7.11, -0.44, s * side], 1.52, 1.36)
      t.beam(p.light, [k * 1.62, -3.62, s * side], [k * 5.21, -3.62, s * side], 0.18, 0.46)
      t.beam(steel, [s * 7.7, -10.14, k * 2.3], [s * 6.59, -2.79, k * 2.3], 1.31, 1.19)
    }
    // An unmanned inspection carriage is guided by the two rack rails,
    // with enough clearance to reverse through its docking jaws.
    const hub = s > 0 ? -56.97 : -34.42
    const ux = 7.68 * s
    core(g, ux, 0, [
      [hub - 3.7, 1.16, 1.63, 0.38, casting],
      [hub - 2.91, 1.24, 1.84, 0.41, p.trim],
      [hub + 1.66, 1.24, 1.84, 0.41, windows(0, tile.vent, 0, p.frame)],
      [hub + 2.74, 1.24, 1.84, 0.41, p.rib],
      [hub + 3.59, 1.1, 1.57, 0.39, casting],
    ])
    // The service bore returns through the compression head, between
    // the two outer shear blocks. Keep its return box at street LOD so
    // there's no apparent gap between the manifold and the overhang.
    t.box(p.frame, [0, -7.57, s * 6.68], [5.71, 5.52, 2.31])
    facade(g, tile.vent, [0, -7.19, 7.861 * s], 4.97, 2.37, 'z', s)
    facade(g, tile.service, [8.796 * s, -8.19, 0], 5.44, 4.57, 'x', s)
    if (lod < 2) continue
    // Pressure manifold and breakaway cover on the rack side. Inspection
    // plates are fitted between the jacking points, clear of the hoses.
    t.box(seal, [8.79 * s, -11.42, 0], [0.16, 1.41, 4.36])
    legend(t, label.interlock, [8.887 * s, -11.42, 0], 3.93, 1.01, 0, [0, 0, -s], Y)
    t.box(steel, [0, -9.27, 7.86 * s], [3.89, 1.34, 0.38])
    legend(t, label.regulator, [0, -9.27, 8.076 * s], 3.48, 0.89, 0, [s, 0, 0], Y)
    for (const k of sides) {
      t.box(steel, [s * 8.791, -9.18, 3.39 * k], [0.21, 7.31, 0.55])
      for (const y of [-12.46, -9.14, -5.91])
        t.pipe(zinc, [8.86 * s, y, 3.39 * k], [8.978 * s, y, 3.39 * k], 0.148, 6)
      const feed = 2.41 * k
      formedTube(
        t,
        copper,
        [
          [feed, -8.74, 7.61 * s],
          [feed, -8.74, 8.32 * s],
          [feed, -10.37, 8.32 * s],
        ],
        0.151,
        0.29,
        7,
      )
      t.pipe(zinc, [feed, -9.99, 8.32 * s], [feed, -10.16, 8.32 * s], 0.219, 9)
    }
    // Guide teeth, horizontal tiebacks and compression seals. These
    // stay inside the structural easement at every permitted height.
    const x = 8.33 * s
    for (const k of sides) t.pipe(zinc, [x, -79.47, k * 0.82], [x, -12.81, k * 0.82], 0.108, 8)
    for (let j = 0; j < 45; j++) {
      const y = -78.46 + j * 1.46
      t.beam(zinc, [x, y, -0.82], [x, y, 0.82], 0.154, 0.136)
      if (j % 6 === 0) {
        t.beam(steel, [s * (u - 0.71), y, 0], [x, y, 0], 0.53, 8.09)
        // Nest the tie ends inside the full-width main collars.
        t.beam(steel, [-3.38, y, s * 6.31], [3.38, y, s * 6.31], 0.33, 4.52)
      }
    }
    for (const k of sides) {
      const q = k * 1.53
      t.pipe(steel, [s * 7.78, hub - 4.27, q], [s * 7.78, hub + 4.27, q], 0.42, 10)
      for (const y of [hub - 3.81, hub + 3.81]) {
        t.pipe(zinc, [s * 7.78, y - 0.38, q], [s * 7.78, y + 0.38, q], 0.58, 9)
        t.pipe(casting, [s * 7.78, y - 0.34, q], [s * 8.33, y + 0.34, k * 0.82], 0.27, 8)
      }
      t.beam(p.light, [s * 8.911, hub + 1.89, k * 0.17], [s * 8.911, hub + 1.89, k * 1.26], 0.18, 0.047)
      for (let i = 0; i < 5; i++) {
        const a = k * 2.47,
          u = 7.39 + i * 1.29
        const y = -4.18 + ((u - 6.19) * 3.17) / 7.52
        t.beam(zinc, [s * u, y - 0.91, a], [s * u, y - 0.48, a], 0.129, 0.34)
      }
      const a = 1.74 * k
      if (!cold) gland(t, [a, -51, z], Y, 0.98, 10)
      for (const y of [-73.51, -31.37, -15.32])
        t.pipe(casting, [a, y - 0.38, z], [a, y + 0.38, z], 1.15, 9)
      // Inspection cables turn into both service boxes instead of
      // passing through their caps or ending on the exposed surface.
      formedTube(
        t,
        copper,
        [
          [s * 7.47, -89, k * 2.37],
          [s * 8.72, -89, k * 2.37],
          [s * 8.72, -10.63, k * 2.37],
          [s * 7.1, -10.63, k * 2.37],
        ],
        0.096,
        0.44,
        7,
      )
    }
    facade(g, tile.service, [8.758 * s, -87.29, 0], 5.99, 6.1, 'x', s)
    t.beam(p.light, [8.741 * s, -83.94, -3.11], [8.741 * s, -83.94, 3.11], 0.19, 0.181)
    for (let i = 0; i < 6; i++) {
      const q = -3.08 + 1.24 * i
      t.pipe(zinc, [q, -13.47, s * 8.42], [q, -13.47, s * 8.73], 0.093, 7)
    }
  }
}

const cs = [1, 0, -1, 0],
  sn = [0, 1, 0, -1]

/** The surveyed rectangle for a naked pier is 22 x 22 metres. The older
 * town can occupy everything outside it. The wider plinths own a separate
 * ground survey, as do the hanging rooms above some of these lifts. */
export function bearingDistricts(
  streets: Streets,
  city: Capital,
  theme: PortTheme,
  roads?: readonly Road[],
) {
  const count = city.bearings?.length ?? 0
  const plinth = new Uint8Array(count)
  const tiers = new Uint8Array(count)
  const turns = new Uint8Array(count)
  const program = new Uint8Array(count)
  for (const [id] of city.plinths ?? []) plinth[id] = 1
  for (const [id, levels, use, turn] of city.vaults ?? []) {
    tiers[id] = levels
    turns[id] = turn
    program[id] = use === 1 ? 1 : use === 3 ? 2 : 0
  }
  // Group by the neighbouring street's use. A long winch and a local
  // passenger exchange do not trade places halfway down a shaft.
  for (const [id, [ward, dx, dz]] of (city.bearings ?? []).entries()) {
    if (tiers[id] || plinth[id]) continue
    const w = city.wards[ward]
    turns[id] = Math.abs(dx) * w[3] > Math.abs(dz) * w[2] ? (dx < 0 ? 3 : 1) : dz < 0 ? 2 : 0
    program[id] = w[10] === 7 ? 1 : w[10] === 6 ? 2 : 0
  }
  const plain = [0, 1].map((lod) => streets.part('bearing ' + lod, (g) => bearing(g, theme, lod)))
  const joint = [0, 1].map((lod) => streets.part('crosshead ' + lod, (g) => crosshead(g, theme, lod)))
  const car = (use: number, piece: number, lod: number) =>
    streets.part('shaft ' + use + '/' + piece + '/' + lod, (g) =>
      occupiedBearing(g, theme, use, lod, piece),
    )
  const far = Array.from({ length: 12 }, (_, i) => car(i >> 2, i & 3, 0))
  const skyline = streets.part('bearing skyline', (g) => horizonBearing(g, theme))
  const transfer = transferHeads(streets, city, theme, roads)

  return function mount(id: number, w: Ward, x: number, z: number, eye: Eye) {
    const [, , , , y, depth, c, s] = w
    const top = y - 32
    const height = depth - 32
    const radius = Math.hypot(x - eye.x, z - eye.z)
    // Beyond the range of the hanging buildings, close the entire span
    // with one section. The near sections register exactly on these ends.
    if (radius > 6200) {
      streets.stand(skyline, x, top, z, c, s, 1, height * 0.01, 1)
      return
    }
    const sleeve = plinth[id] ? height : tiers[id] ? 4.55 + tiers[id] * 64 : 0
    // The eye may be beneath the highway at the bottom of a 700m pier.
    // Test the actual interval, not the altitude of the deck or ward.
    const lateral = Math.max(0, radius - 15.55)
    if (sleeve) {
      const d = Math.hypot(lateral, Math.max(0, eye.y - top, top - sleeve - eye.y))
      const close = d < 122 ? streets.part('bearing 2', (g) => bearing(g, theme, 2)) : undefined
      const model = close && streets.request(close, d + 36) ? close : plain[+(d < 770)]
      streets.stand(model, x, top, z, c, s, 0.67, sleeve * 0.01, 0.67)
    }
    if (plinth[id]) return
    if (!tiers[id]) transfer?.(id, x, top, z, c, s, Math.hypot(radius, eye.y - top))

    const angle = turns[id],
      use = program[id]
    const a = c * cs[angle] - s * sn[angle],
      b = s * cs[angle] + c * sn[angle]
    const high = top - sleeve
    if (tiers[id])
      streets.stand(joint[+(lateral < 690 && Math.abs(eye.y - high) < 690)], x, high, z, a, b)
    const length = height - sleeve
    if (length <= 0) return
    const n = Math.max(1, Math.round(length / 100)),
      step = length / n
    const bound = Math.hypot(15.55, step * 0.5)
    for (let j = 0; j < n; j++) {
      const h = high - j * step
      if (!streets.visible(x, h - step * 0.5, z, bound)) continue
      const piece = n === 1 ? 0 : j === 0 ? 1 : j + 1 === n ? 3 : 2
      let model = far[use * 4 + piece]
      if (lateral < 820) {
        const distance = Math.hypot(lateral, Math.max(0, eye.y - h, h - step - eye.y))
        if (distance < 820) {
          const wanted = distance < 132 ? car(use, piece, 2) : undefined
          if (wanted && streets.request(wanted, distance + 6)) model = wanted
          else {
            const middle = car(use, piece, 1)
            if (streets.request(middle, distance + 26)) model = middle
          }
        }
      }
      streets.stand(model, x, h, z, a, b, 1, step * 0.01, 1)
    }
  }
}
