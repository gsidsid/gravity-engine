import { tenderStage, tenderDeck } from '../citykit/glazing/tender.ts'
import { canopyBars, flightGlass, pressurePane, saloonReturns } from '../citykit/glazing/flightFrames'
import { flightPaint as p } from '../vessel/paint'
import { add, along, mul, tau, tilt, type Coating, type V } from '../vessel/geometry'
import type { AirLane } from '../simulation/aviation'
import type { Slices } from './slices'
import { Airframe, foil, hull, spun, type Plate, type Station, type Surface } from './airframe'

// The working aircraft of the port. One unit is a metre at tender scale, +X
// is forward, Y up, Z starboard. The livery comes from the material: these
// four coatings only say which of its colours a skin carries.
const body: Coating = [0xb3bdb9, 0.39, 0.166],
  trim: Coating = [0x718082, 0.42, 0.25],
  stripe: Coating = [0x30949b, 0.34, 0.086],
  utility: Coating = [0xe9912c, 0.4, 0.174]
const frame: Coating = [0x2b3035, 0.55, 0.42],
  alloy: Coating = [0x59605f, 0.42, 0.7],
  strobe: Coating = [0xff3417, 0.18, 7],
  heat: Coating = [0xa8f0ff, 0.23, 8]
const sides = [-1, 1] as const
const upright = along([0, 0, 0], [0, 1, 0])

const span = (a: number, b: number, n: number) =>
  Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n)

/** A louvred opening sunk between the skins around it. */
function grille(g: Airframe, s: Surface, u: number, v: number, long: number, wide: number, n = 7) {
  if (!g.fine) return
  const { at, axes } = g.frame(s, u, v)
  const put = (x: number, y: number, z: number) =>
    add(at, add(mul(axes[0], x), add(mul(axes[1], y), mul(axes[2], z))))
  g.box(p.shadow, put(0, 0.03, 0), [long, 0.05, wide], 0, axes)
  for (const e of sides) {
    g.box(alloy, put(0, 0.06, (e * wide) / 2), [long + 0.1, 0.1, 0.05], 0.018, axes)
    g.box(alloy, put((e * long) / 2, 0.06, 0), [0.05, 0.1, wide], 0.018, axes)
  }
  const c = Math.cos(0.6),
    q = Math.sin(0.6)
  const blade: [V, V, V] = [
    add(mul(axes[0], c), mul(axes[1], q)),
    add(mul(axes[1], c), mul(axes[0], -q)),
    axes[2],
  ]
  for (let i = 0; i < n; i++)
    g.box(
      p.graphite,
      put(((i + 0.5) / n - 0.5) * long, 0.07, 0),
      [(long / n) * 0.95, 0.02, wide - 0.04],
      0,
      blade,
    )
}

/** Four small attitude jets in a faired block. */
function jets(g: Airframe, s: Surface, u: number, v: number) {
  const { at, axes } = g.frame(s, u, v)
  g.box(p.graphite, add(at, mul(axes[1], 0.06)), [0.56, 0.17, 0.42], 0.06, axes)
  if (!g.fine) return
  for (const [x, z] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    const way = add(mul(axes[0], x), mul(axes[2], z)),
      from = add(add(at, mul(axes[1], 0.1)), mul(way, x ? 0.2 : 0.13))
    g.turn(
      p.tungsten,
      from,
      [
        [0, 0.03],
        [0.13, 0.075],
        [0.135, 0.06],
        [0.04, 0.02],
      ],
      12,
      along([0, 0, 0], way),
    )
  }
}

/** An intake that stands off the skin on a splitter, with a rolled lip. */
function scoop(
  g: Airframe,
  s: Surface,
  u: number,
  v: number,
  long: number,
  wide: number,
  coat: Coating,
) {
  const { at, axes } = g.frame(s, u, v)
  const shape = hull([
    [-long, 0.12 * wide, 0.03, 0.03, 0, 2.6],
    [-long * 0.55, 0.42 * wide, 0.2 * wide, 0.12, 0.05, 3],
    [-long * 0.12, 0.5 * wide, 0.34 * wide, 0.14, 0.12, 3.6],
    [0, 0.49 * wide, 0.34 * wide, 0.14, 0.14, 3.6],
  ])
  const turn = (q: V): V => add(mul(axes[0], q[0]), add(mul(axes[1], q[1]), mul(axes[2], q[2])))
  const shell: Surface = {
    at: (a, b) => add(at, turn(shape.at(a, b))),
    out: (a, b) => turn(shape.out(a, b)),
  }
  g.clad(
    shell,
    [-long + 0.01, -long * 0.4, -0.09, 0],
    [0, 0.18, 0.34],
    (i) => ({ coat: i === 2 ? p.steel : coat, lift: 0.03 }),
    frame,
  )
  g.skin(shell, frame, [-long, -0.02], [0, 1], -0.02)
  g.box(p.shadow, add(at, turn([-0.06, 0.14 + 0.1 * wide, 0])), [0.02, 0.4 * wide, 0.9 * wide], 0, axes)
  if (!g.fine) return
  for (const k of [-0.3, 0, 0.3])
    g.box(
      p.graphite,
      add(at, turn([-0.02, 0.14 + 0.1 * wide, k * wide])),
      [0.12, 0.42 * wide, 0.03],
      0.01,
      axes,
    )
}

function blade(g: Airframe, s: Surface, u: number, v: number, h: number) {
  if (!g.fine) return
  const { at, axes } = g.frame(s, u, v)
  const tip = add(add(at, mul(axes[1], h)), mul(axes[0], -h * 0.55))
  g.skin(foil(at, tip, [h * 0.62, h * 0.24], [0.07, 0.03]), p.ecru, [0, 1])
  g.box(p.graphite, at, [h * 0.8, 0.05, 0.16], 0.02, axes)
}

/** A stabilised camera ball in a yoke. */
function eyeball(g: Airframe, at: V, r: number) {
  const ball = span(-0.5, 0.5, 8).map((t): [number, number] => [
    r * Math.sin(t * Math.PI),
    Math.max(0.001, r * Math.cos(t * Math.PI)),
  ])
  g.skin(spun(at, upright, ball), p.graphite, [0, 1])
  if (!g.fine) return
  g.turn(
    alloy,
    add(at, [0, r * 0.75, 0]),
    [
      [0, r * 0.8],
      [r * 0.5, r * 0.95],
      [r * 0.7, r * 0.95],
    ],
    20,
    upright,
  )
  for (const [y, z, w] of [
    [0.1, 0.3, 0.36],
    [0.1, -0.34, 0.24],
  ])
    g.turn(
      p.steel,
      add(at, [r * 0.78, y * r, z * r]),
      [
        [0, w * r],
        [r * 0.26, w * r],
        [r * 0.26, w * r * 0.8],
        [r * 0.12, w * r * 0.75],
      ],
      16,
    )
  g.turn(
    p.canopy,
    add(at, [r * 0.9, 0.1 * r, 0.3 * r]),
    [
      [0, r * 0.28],
      [r * 0.05, 0.001],
    ],
    16,
  )
}

/** A ducted lift fan: rolled intake lip, split cowling over a dark case,
 * stators, spinner, and thrust vanes below. */
function pod(g: Airframe, x: number, z: number, r: number, s: number, accent: Coating, tender = false) {
  const at: V = [x, 0.37, z]
  const scaled = (rows: [number, number][]) => rows.map(([a, b]): [number, number] => [a * r, b * r])
  const cowl = spun(
    at,
    upright,
    scaled([
      [-0.6, 0.84],
      [-0.52, 0.91],
      [-0.36, 0.955],
      [-0.1, 0.985],
      [0.2, 1],
      [0.42, 0.985],
      [0.54, 0.93],
    ]),
  )
  const lip = spun(
    at,
    upright,
    scaled([
      [0.5, 0.95],
      [0.575, 0.91],
      [0.615, 0.845],
      [0.595, 0.77],
      [0.5, 0.705],
      [0.34, 0.662],
      [0.2, 0.655],
    ]),
  )
  if (g.fine) g.skin(cowl, frame, [0, 1], [0, 1], -0.05)
  // Doors above and exhaust petals below, with the actuator bay open between.
  g.clad(
    cowl,
    [0.0, 0.2],
    span(0, 1, 18),
    (_, j) => ({ coat: j % 6 === 5 ? alloy : p.graphite, lift: 0.03 }),
    frame,
    { mirror: false },
  )
  g.clad(cowl, [0.2, 0.235], span(0, 1, 4), () => ({ coat: p.tungsten, lift: 0.07 }), frame, {
    mirror: false,
  })
  g.clad(cowl, [0.36, 0.4], span(0.125, 1.125, 4), () => ({ coat: p.tungsten, lift: 0.07 }), frame, {
    mirror: false,
  })
  g.clad(
    cowl,
    [0.4, 0.84],
    [0, 0.11, 0.25, 0.42, 0.5, 0.64, 0.75, 0.89, 1],
    (_, j) => ({ coat: j % 4 === 2 ? trim : body, lift: j % 4 === 2 ? 0.05 : 0.085, edge: 0.026 }),
    frame,
    { mirror: false },
  )
  g.clad(
    cowl,
    [0.84, 0.985],
    span(0.06, 1.06, 5),
    (_, j) => ({ coat: j === 2 ? accent : trim, lift: 0.06, edge: 0.022 }),
    frame,
    { mirror: false },
  )
  if (!g.fine) g.skin(cowl, frame, [0.2, 0.42])
  if (g.fine) {
    for (let j = 0; j < 14; j++) {
      const { at: q, axes } = g.frame(cowl, 0.298, j / 14)
      if (j % 7 === 3) g.box(p.graphite, q, [0.13 * r, 0.24, 0.3 * r], 0.05, axes)
      else if (j % 2)
        g.beam(
          alloy,
          add(q, mul(axes[0], -0.08 * r)),
          add(add(q, mul(axes[0], 0.08 * r)), mul(axes[2], 0.12 * r)),
          0.075,
          0.075,
          0.02,
        )
      else {
        g.box(j % 4 ? p.tungsten : alloy, q, [0.1 * r, 0.14, 0.16 * r], 0.03, axes)
        g.pipe(p.nickel, add(q, mul(axes[2], -0.17 * r)), add(q, mul(axes[2], 0.17 * r)), 0.03, 8)
      }
    }
    const ring = (h: number, c: Coating, k: number) =>
      g.turn(
        c,
        [x, 0.37 + h * r, z],
        span(0, 1, 8).map((t): [number, number] => [
          k * Math.cos(t * tau),
          0.965 * r + k * Math.sin(t * tau),
        ]),
        40,
        upright,
      )
    ring(-0.2, p.copper, 0.028)
    ring(-0.15, p.rubber, 0.038)
  }
  const round = (a: number, b: number, h: number): V => [
    x + b * r * Math.cos(a),
    0.37 + h * r,
    z + b * r * Math.sin(a),
  ]
  if (tender) tenderStage(g, at, r, s)
  else {
    g.skin(lip, p.steel, [0, 0.55], [0, 1], 0.03)
    g.skin(lip, frame, [0.55, 1], [0, 1], 0.03)
    // The disc is turned into blurred blades by the material.
    g.turn(
      p.shadow,
      at,
      scaled([
        [0.225, 0.654],
        [0.225, 0.015],
      ]),
      36,
      upright,
    )
    const nose = spun(
      at,
      upright,
      scaled([
        [0.21, 0.2],
        [0.34, 0.185],
        [0.45, 0.13],
        [0.51, 0.06],
        [0.525, 0.002],
      ]),
    )
    g.skin(nose, p.graphite, [0, 1])
    g.turn(
      frame,
      at,
      scaled([
        [-0.6, 0.79],
        [-0.64, 0.75],
        [-0.6, 0.7],
        [-0.45, 0.68],
      ]),
      32,
      upright,
    )
    g.turn(
      heat,
      at,
      scaled([
        [-0.56, 0.69],
        [-0.56, 0.012],
      ]),
      32,
      upright,
    )
    const spokes = g.fine ? 7 : 3
    for (let j = 0; j < spokes; j++) {
      const a = (j / spokes) * tau + 0.2
      g.skin(
        foil(round(a, 0.16, 0.4), round(a, 0.72, 0.47), [0.15 * r, 0.1 * r], [0.05 * r, 0.035 * r]),
        alloy,
        [0, 1],
      )
    }
    // Swivelling vanes steer the exhaust.
    for (let j = -2; j <= 2; j++) {
      const w = 0.66 * Math.sqrt(1 - (j / 3.1) ** 2)
      g.box(
        p.tungsten,
        [x + j * 0.24 * r, 0.37 - 0.65 * r, z],
        [0.035 * r, 0.17 * r, 2 * w * r],
        0.012,
        tilt(0.12),
      )
    }
  }
  if (g.fine) {
    for (let j = 0; j < 10; j++) {
      const a = ((j + 0.5) / 10) * tau
      const { at: q, axes } = g.frame(cowl, 0.835, j / 10 + 0.08)
      g.box(alloy, add(q, mul(axes[1], 0.07)), [0.2, 0.05, 0.11], 0.018, axes)
      g.box(p.tungsten, round(a, 0.74, -0.6), [0.07 * r, 0.1 * r, 0.07 * r], 0.02)
    }
  }
  // Outboard: the gearbox fairing with its lamp and intake.
  const o = z + s * 0.98 * r
  const box = hull([
    [-1.05, 0.05, 0.05, 0.05, 0.02, 2.4],
    [-0.75, 0.2, 0.2, 0.2, 0.02, 2.6],
    [0.1, 0.3, 0.27, 0.28, 0, 3],
    [0.7, 0.26, 0.22, 0.22, 0, 2.8],
    [0.95, 0.1, 0.1, 0.1, 0, 2.4],
  ])
  const side: Surface = { at: (u, v) => add(box.at(u, v), [x, 0.42, o]), out: box.out }
  if (g.fine) g.skin(side, frame, [-1.05, 0.95])
  g.clad(
    side,
    [-1.03, -0.42, 0.34, 0.93],
    [0, 0.2, 0.5],
    (i, j) => ({ coat: i === 1 && j ? p.graphite : trim, lift: 0.035 }),
    frame,
  )
  g.box(s > 0 ? p.aqua : p.nav, [x + 0.1, 0.5, o + s * 0.33], [0.42, 0.06, 0.03], 0.008)
  grille(g, side, -0.05, s > 0 ? 0.34 : 0.66, 0.5, 0.2, 6)
}

/** The arm between a body and its fan, with a trunnion at the end. */
function arm(g: Airframe, x: number, from: V, z: number, r: number, s: number, chord: number) {
  const root: V = from,
    tip: V = [x, 0.4, z - s * r * 0.96]
  const wing = foil(root, tip, [chord, chord * 0.62], [0.62, 0.42], 0.1 * s)
  if (g.fine) g.skin(wing, frame, [0, 1])
  const front = [0, 0.13, 0.31, 0.4, 0.5]
  g.clad(
    wing,
    [0, 0.12, 0.5, 0.93],
    front,
    (i, j) =>
      i === 0
        ? { coat: trim, lift: 0.06 }
        : j === 0
          ? { coat: p.steel, lift: 0.03 }
          : j === 2 && i === 1
            ? undefined
            : { coat: j === 3 ? trim : body, lift: 0.045 },
    frame,
    { lean: (i, j) => (i === 2 ? (j - 2) * 0.045 : 0) },
  )
  const hub = along([x, 0.4, tip[2] - s * 0.32], [x, 0.4, tip[2] + s * 0.3])
  g.turn(
    alloy,
    [x, 0.4, tip[2] - s * 0.3],
    [
      [0, 0.24],
      [0.03, 0.4],
      [0.2, 0.42],
      [0.24, 0.34],
      [0.34, 0.34],
      [0.38, 0.46],
      [0.55, 0.46],
    ],
    g.fine ? 28 : 12,
    hub,
  )
  const lift: V = [0, 0.32, 0]
  g.hose(
    p.rubber,
    [
      add(root, [chord * 0.12, 0.34, 0]),
      add(add(mul(root, 0.5), mul(tip, 0.5)), [0.1, 0.34, 0]),
      add(tip, [0.12, 0.42, 0]),
    ],
    0.045,
  )
  g.hose(
    p.copper,
    [
      add(root, [-chord * 0.06, 0.36, 0]),
      add(add(mul(root, 0.5), mul(tip, 0.5)), [-0.12, 0.34, 0]),
      add(tip, add(lift, [-0.12, 0.1, 0])),
    ],
    0.03,
  )
}

/** A swept fin with a separate rudder and a lamp in its cap. */
function fin(g: Airframe, x: number, y: number, z: number, s: number, flare: number, h = 2.9) {
  const root: V = [x, y, z],
    tip: V = [x - h * 0.62, y + h, z + s * h * flare]
  const f = foil(root, tip, [3.1, 1.35], [0.4, 0.15])
  if (g.fine) g.skin(f, frame, [0, 1])
  const around = [0, 0.1, 0.33, 0.36, 0.5]
  g.clad(
    f,
    [0, 0.1, 0.46, 0.8, 0.9, 1],
    around,
    (i, j) =>
      i === 0
        ? { coat: p.graphite, lift: 0.05 }
        : j === 2
          ? undefined
          : i === 3
            ? { coat: stripe, lift: 0.03 }
            : i === 4
              ? { coat: trim, lift: 0.04 }
              : j === 0
                ? { coat: p.steel, lift: 0.02 }
                : { coat: body, lift: 0.035 },
    frame,
    { lean: (i) => (i === 2 ? 0.02 : 0) },
  )
  const cap: V = add(tip, [0, 0.02, 0])
  g.skin(foil(cap, add(cap, [-0.12, 0.12, 0]), [1.35, 0.5], [0.15, 0.05]), p.graphite, [0, 1])
  g.box(strobe, add(cap, [-0.12, 0.13, 0]), [0.24, 0.05, 0.05], 0.015)
  if (g.fine)
    for (const u of [0.22, 0.42, 0.66]) {
      const { at, axes } = g.frame(f, u, 0.345)
      g.box(alloy, at, [0.3, 0.09, 0.16], 0.03, axes)
      const [a, b] = [g.frame(f, u, 0.655)].map((q) => [q.at, q.axes] as const).flat() as [V, [V, V, V]]
      g.box(alloy, a, [0.3, 0.09, 0.16], 0.03, b)
    }
}

/** A main drive: petals around a deep hot throat. */
function nozzle(g: Airframe, x: number, y: number, z: number, r: number) {
  const back = along([0, 0, 0], [-1, 0, 0])
  const bell = spun([x, y, z], back, [
    [-0.5 * r, 1.0 * r],
    [0, 1.02 * r],
    [0.45 * r, 0.93 * r],
    [0.95 * r, 0.76 * r],
  ])
  g.skin(bell, frame, [0, 1])
  g.clad(
    bell,
    [0.36, 0.98],
    span(0, 1, 14),
    () => ({ coat: p.tungsten, lift: 0.035, gap: 0.03 }),
    frame,
    { mirror: false },
  )
  g.clad(
    bell,
    [0.16, 0.36],
    span(0.02, 1.02, 7),
    (_, j) => ({ coat: j % 3 ? alloy : p.graphite, lift: 0.07 }),
    frame,
    { mirror: false },
  )
  const n = g.fine ? 32 : 14
  g.turn(
    p.carbon,
    [x, y, z],
    [
      [0.95 * r, 0.77 * r],
      [0.93 * r, 0.71 * r],
      [0.4 * r, 0.6 * r],
      [0.1 * r, 0.52 * r],
    ],
    n,
    back,
  )
  g.turn(
    heat,
    [x, y, z],
    [
      [0.14 * r, 0.53 * r],
      [0.12 * r, 0.2 * r],
    ],
    n,
    back,
  )
  g.skin(
    spun([x, y, z], back, [
      [0.05 * r, 0.24 * r],
      [0.3 * r, 0.2 * r],
      [0.6 * r, 0.002],
    ]),
    p.nickel,
    [0, 1],
  )
  if (g.fine)
    for (let j = 0; j < 7; j++) {
      const a = (j / 7) * tau + 0.2
      const o = (b: number, k: number): V => [
        x - k * r,
        y + b * r * Math.cos(a),
        z + b * r * Math.sin(a),
      ]
      g.pipe(p.steel, o(1.1, -0.1), o(1.0, 0.5), 0.045 * r, 8)
      g.pipe(p.nickel, o(1.0, 0.5), o(0.93, 0.72), 0.026 * r, 8)
    }
}

/** A pressure flask with straps and end fittings. */
function flask(g: Airframe, at: V, long: number, r: number, coat: Coating, straps = 4) {
  const h = long / 2
  const s = spun(
    at,
    [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    ],
    [
      [-h, 0.002],
      [-h + 0.06 * r, 0.42 * r],
      [-h + 0.3 * r, 0.76 * r],
      [-h + 0.75 * r, 0.97 * r],
      [-h + 1.1 * r, r],
      [h - 1.1 * r, r],
      [h - 0.75 * r, 0.97 * r],
      [h - 0.3 * r, 0.76 * r],
      [h - 0.06 * r, 0.42 * r],
      [h, 0.002],
    ],
  )
  g.skin(s, coat, [0, 1])
  for (let i = 0; i < straps; i++) {
    const x = at[0] + (((i + 0.5) / straps) * 2 - 1) * (h - 0.9 * r)
    g.band(p.graphite, [x, at[1], at[2]], -0.09, 0.09, r + 0.045, r - 0.03, 0.03, g.fine ? 32 : 12)
    if (g.fine) g.box(alloy, [x, at[1] + r + 0.05, at[2]], [0.24, 0.16, 0.3], 0.04)
  }
  for (const e of sides) {
    g.turn(
      p.steel,
      [at[0] + e * (h - 0.12), at[1], at[2]],
      [
        [0, 0.3 * r],
        [0.16, 0.3 * r],
        [0.2, 0.22 * r],
        [0.34, 0.2 * r],
        [0.34, 0],
      ],
      18,
      along([0, 0, 0], [e, 0, 0]),
    )
  }
  if (g.fine)
    g.hose(
      p.steel,
      [
        add(at, [-h + 0.4 * r, 0.86 * r, 0]),
        add(at, [-0.4 * h, r + 0.09, 0.1]),
        add(at, [0.4 * h, r + 0.09, 0.1]),
        add(at, [h - 0.4 * r, 0.86 * r, 0]),
      ],
      0.05,
    )
}

function nosecap(g: Airframe, s: Surface, from: number, edge: number, to: number) {
  g.skin(s, p.graphite, [edge - 0.05, to], [0, 1], 0.03)
  g.clad(
    s,
    [from, edge],
    [0, 0.1, 0.19, 0.3, 0.41, 0.5],
    (_, j) => ({ coat: j === 2 ? p.tungsten : p.graphite, lift: j % 2 ? 0.075 : 0.05, edge: 0.02 }),
    frame,
  )
}

/** The working face of a blunt nose: a louvred cooler between lamp clusters,
 * a sensor strip above and a towing beam below. */
function mask(g: Airframe, x: number, y: number, wide: number, high: number) {
  g.box(p.shadow, [x, y, 0], [0.12, high * 1.25, wide * 1.05], 0.03)
  const n = g.fine ? 7 : 3
  for (let i = 0; i < n; i++)
    g.box(
      alloy,
      [x + 0.06, y + ((i + 0.5) / n - 0.5) * high * 1.15, 0],
      [0.11, 0.024, wide],
      0.008,
      tilt(-0.5),
    )
  for (const e of sides) {
    const z = e * (wide * 0.5 + 0.2)
    g.box(p.graphite, [x, y, z], [0.26, high * 1.3, 0.34], 0.06)
    for (const k of [-0.27, 0.27]) {
      const q: V = [x + 0.1, y + k * high * 1.05, z]
      g.turn(
        p.steel,
        q,
        [
          [0, 0.13],
          [0.07, 0.135],
          [0.07, 0.11],
          [0.02, 0.09],
        ],
        g.fine ? 24 : 8,
      )
      g.turn(
        p.lamp,
        q,
        [
          [0.02, 0.1],
          [0.04, 0.001],
        ],
        g.fine ? 20 : 8,
      )
    }
    g.box(alloy, [x - 0.02, y - high * 0.95, e * wide * 0.36], [0.4, 0.13, 0.1], 0.03)
    if (g.fine)
      g.turn(
        p.steel,
        [x + 0.17, y - high * 0.95, e * wide * 0.36],
        [
          [-0.03, 0.05],
          [-0.03, 0.09],
          [0.03, 0.09],
          [0.03, 0.05],
          [-0.03, 0.05],
        ],
        14,
        along([0, 0, 0], [0, 0, 1]),
      )
  }
  g.box(p.tungsten, [x - 0.03, y - high * 0.8, 0], [0.24, 0.15, wide + 0.62], 0.05)
  g.box(p.canopy, [x, y + high * 0.78, 0], [0.13, 0.085, wide + 0.3], 0.03)
}

/** Headlamps, a sensor bar and tow points under the nose. */
function chin(g: Airframe, s: Surface, x: number, low: number, wide: number) {
  for (const e of sides) {
    const { at, axes } = g.frame(s, x, e * low)
    const face: [V, V, V] = [axes[0], axes[1], axes[2]]
    g.box(p.graphite, add(at, mul(axes[1], 0.03)), [0.62, 0.16, 0.4], 0.06, face)
    if (g.fine)
      for (const k of [-0.15, 0.13]) {
        const q = add(add(at, mul(axes[1], 0.1)), mul(axes[0], k))
        g.turn(
          p.steel,
          q,
          [
            [0, 0.125],
            [0.05, 0.125],
            [0.05, 0.1],
            [0.01, 0.085],
          ],
          18,
          along([0, 0, 0], axes[1]),
        )
      }
    for (const k of [-0.15, 0.13]) {
      const q = add(add(at, mul(axes[1], 0.115)), mul(axes[0], k))
      g.turn(
        p.lamp,
        q,
        [
          [0, 0.09],
          [0.015, 0.001],
        ],
        g.fine ? 16 : 6,
        along([0, 0, 0], axes[1]),
      )
    }
  }
  if (!g.fine) return
  const c = g.frame(s, x - 0.2, 0.5)
  g.box(p.graphite, add(c.at, mul(c.axes[1], 0.06)), [0.5, 0.2, wide], 0.07, c.axes)
  for (const e of sides)
    g.box(
      alloy,
      add(add(c.at, mul(c.axes[1], 0.16)), mul(c.axes[2], e * wide * 0.32)),
      [0.26, 0.16, 0.12],
      0.04,
      c.axes,
    )
}

/** A cabin that grows out of the hull: glazing in frames, a roof skin with an
 * overhang, and wipers. */
function cockpit(g: Airframe, rows: Station[], glass: readonly number[], roof: Coating, canopy: Coating) {
  const s = hull(rows),
    first = rows[0][0],
    last = rows[rows.length - 1][0]
  // The pressure gasket returns to a recessed liner. Keep it inside
  // the least convex face of the compound windscreen at all stations.
  if (g.fine) g.skin(s, frame, [first, last], [0, 1], -.017)
  const around = [0, 0.085, 0.165, 0.235, 0.32]
  const us = [first + 0.03, first + (glass[0] - first) * 0.5, ...glass, last - 0.04]
  const panes = glass.length - 1
  // Flat centre bridge with short swept shoulders. The old chevron
  // pushed the centre post almost into the forward fairing.
  const kick = [0.032, 0, -0.127, -0.343, -0.441]
  const rake = (i: number, j: number) => i > 1 && i < us.length - 1 ? kick[j] : 0
  g.clad(
    s,
    us,
    around,
    (i, j): Plate | undefined => {
      const pane = i - 2
      if (j < 3 && pane >= 0 && pane < panes && !(pane === 0 && j === 0))
        return pressurePane(g, s, us, around, i, j, rake, canopy)
      if (pane === panes) return { coat: p.graphite, lift: 0.01, edge: 0.015 }
      if (i <= 2 && j === 0) return { coat: roof, lift: 0.09, edge: 0.026 }
      return { coat: j === 3 ? trim : body, lift: 0.06, edge: 0.022 }
    },
    frame,
    { lean: rake },
  )
  canopyBars(g, s, glass, around, rake)
  if (g.fine) {
    for (const e of sides) {
      const u = us[us.length - 2]
      const a = g.frame(s, u - 0.05, e * 0.03),
        b = g.frame(s, u - 0.75, e * 0.075)
      g.beam(p.rubber, add(a.at, mul(a.axes[1], 0.06)), add(b.at, mul(b.axes[1], 0.06)), 0.03, 0.045)
      g.pipe(p.steel, a.at, add(a.at, mul(a.axes[1], 0.09)), 0.05, 10)
    }
  }
  return s
}

function* survey(g: Airframe, issue: number): Slices<void> {
  const s = hull([
    [-8.0, 1.5, 1.42, 1.42, 0.5, 2, 2],
    [-6.2, 1.85, 1.55, 1.45, 0.42, 2.6, 2.8],
    [-3.2, 2.15, 1.5, 1.4, 0.3, 3.4, 3.8],
    [1, 2.2, 1.4, 1.38, 0.2, 3.6, 4.2],
    [4.2, 2.05, 1.32, 1.3, 0.1, 3.4, 4],
    [6.8, 1.68, 1.0, 1.1, -0.06, 3, 3.6],
    [8.8, 1.1, 0.6, 0.78, -0.26, 2.7, 3],
    [9.7, 0.7, 0.36, 0.52, -0.38, 2.4, 2.6],
    [10.05, 0.5, 0.25, 0.4, -0.42, 2.2, 2.3],
    [10.26, 0.29, 0.15, 0.23, -0.45, 2, 2],
    [10.33, 0.14, 0.07, 0.11, -0.46, 2, 2],
    [10.35, 0.01, 0.01, 0.01, -0.46, 2, 2],
  ])
  if (g.fine) g.skin(s, frame, [-8, 10.35])
  yield
  const us = [-7.96, -6.75, -5.2, -3.1, -1.35, 0.9, 2.9, 4.6, 6.4, 7.9, 9.32]
  const vs = [0, 0.07, 0.165, 0.235, 0.31, 0.4, 0.5]
  yield* g.cladding(
    s,
    us,
    vs,
    (i, j) => {
      if (i === 0) return { coat: j % 2 ? p.tungsten : alloy, lift: 0.04 }
      if (j === 0) return i % 3 === 1 ? undefined : { coat: trim, lift: 0.06 }
      if (j === 3) return i > 1 && i < 7 ? undefined : { coat: trim, lift: 0.03 }
      if (j === 2 && (i === 4 || i === 8)) return { coat: stripe, lift: 0.055 }
      return { coat: j > 3 ? trim : body, lift: j === 1 || j === 2 ? 0.08 : 0.055, edge: 0.024 }
    },
    frame,
    { lean: (i, j) => (i > 2 && i < 9 ? 0.28 * ((j + i) % 2 ? j - 2 : 2 - j) * 0.5 : 0) },
  )
  g.skin(s, trim, [9.34, 10.35], [0, 1], 0.05)
  yield
  cockpit(
    g,
    [
      [1.6, 0.3, 0.1, 0.4, 1.35, 2.2],
      [2.7, 1.1, 0.85, 0.8, 1.2, 2.4],
      [4.4, 1.38, 1.22, 1, 1.1, 2.5],
      [6.1, 1.24, 1.0, 1, 0.92, 2.4],
      [7.3, 0.96, 0.6, 0.8, 0.66, 2.3],
      [8.25, 0.4, 0.03, 0.5, 0.12, 2],
    ],
    [3.5, 4.75, 6.1, 7.55],
    body,
    flightGlass.tender,
  )
  nozzle(g, -8, 0.5, 0, 1.42)
  for (const e of sides) {
    pod(g, -4.327, 5.521 * e, 2.214, e, stripe, true)
    pod(g, 4.844, 4.367 * e, 1.61, e, stripe, true)
    arm(g, -4.327, [-4.1, 0.45, 1.85 * e], 5.521 * e, 2.214, e, 2.7)
    arm(g, 4.844, [4.5, 0.25, 1.75 * e], 4.367 * e, 1.61, e, 1.9)
    fin(g, -5.4, 1.35, 1.25 * e, e, 0.3)
    flask(g, [-0.55, -1.0, 2.2 * e], 5.4, 0.74, issue === 2 ? p.ecru : utility, 3)
    for (const x of [-1.9, 0.8])
      g.beam(alloy, [x, -0.1, 1.9 * e], [x, -0.75, 2.2 * e], 0.34, 0.24, 0.05)
    // Machinery in the open channel along the flank.
    for (const [k, x] of [-2.6, -1.2, 0.4, 1.7, 3.3].entries()) {
      const { at, axes } = g.frame(s, x, e * 0.27)
      g.box(k % 2 ? p.graphite : alloy, at, [0.8, 0.16, 0.34], 0.05, axes)
    }
    g.hose(
      p.copper,
      [-3.4, -1.5, 0.6, 2.6, 4.4].map((x) => add(s.at(x, e * 0.252), mul(s.out(x, e * 0.252), 0.05))),
      0.05,
    )
    g.hose(
      p.rubber,
      [-3.4, -1.5, 0.6, 2.6, 4.4].map((x) => add(s.at(x, e * 0.292), mul(s.out(x, e * 0.292), 0.04))),
      0.065,
    )
    scoop(g, s, -2.9, e * 0.125, 2.6, 1.15, body)
    jets(g, s, 8.35, e * 0.2)
    jets(g, s, -6.0, e * 0.31)
    yield
  }
  // Spine equipment where the top skins are left off, and the survey boom.
  for (const x of [-5.95, -0.2]) grille(g, s, x, 0, 1.2, 0.8, 9)
  tenderDeck(g, s)
  g.pipe(p.graphite, [1.5, -1.62, 0], [8.1, -1.42, 0], 0.27, g.fine ? 20 : 10)
  g.pipe(p.steel, [8.1, -1.42, 0], [10.2, -1.36, 0], 0.16, g.fine ? 18 : 8)
  g.pipe(p.nickel, [10.2, -1.36, 0], [11.3, -1.33, 0], 0.075, 10)
  for (const x of [1.9, 4.4, 7.2])
    g.band(alloy, [x, -1.62 + (x - 1.5) * 0.03, 0], -0.12, 0.12, 0.36, 0.2, 0.04, g.fine ? 24 : 10)
  eyeball(g, [7.7, -1.45 + 0.02, 0.62], 0.3)
  chin(g, s, 8.75, 0.31, 0.7)
  blade(g, s, 0.6, 0, 0.62)
  blade(g, s, -3.9, 0.5, 0.5)
}

function* regional(g: Airframe, issue: number): Slices<void> {
  const s = hull([
    [-8.9, 1.9, 1.2, 1.05, 0.55, 3.4, 3.4],
    [-6.6, 2.35, 1.75, 1.55, 0.45, 3.4, 3.8],
    [-3, 2.5, 1.9, 1.75, 0.4, 3.6, 4.6],
    [4, 2.5, 1.9, 1.78, 0.38, 3.6, 4.6],
    [7, 2.3, 1.7, 1.7, 0.25, 3.3, 4],
    [9, 1.85, 1.1, 1.42, -0.02, 2.9, 3.4],
    [9.9, 1.5, 0.72, 1.16, -0.2, 3.2, 3.6],
    [10.22, 1.36, 0.6, 1.02, -0.24, 3.2, 3.6],
    [10.36, 1.1, 0.46, 0.8, -0.26, 3, 3.2],
    [10.42, 0.7, 0.28, 0.5, -0.27, 2.8, 2.8],
    [10.44, 0.35, 0.14, 0.25, -0.27, 2.4, 2.4],
    [10.45, 0.01, 0.01, 0.01, -0.27, 2, 2],
  ])
  if (g.fine) g.skin(s, frame, [-8.9, 10.45])
  yield
  g.skin(
    hull([
      [-8.93, 0.3, 0.2, 0.2, 0.55, 3],
      [-8.9, 1.86, 1.16, 1.01, 0.55, 3],
    ]),
    frame,
    [-8.93, -8.9],
  )
  const us = [
    -8.86, -7.5, -6.1, -4.95, -3.8, -2.65, -1.5, -0.35, 0.8, 1.95, 3.1, 4.25, 5.9, 6.9, 7.9, 8.9, 9.82,
  ]
  const vs = [0, 0.055, 0.125, 0.172, 0.232, 0.262, 0.34, 0.425, 0.5]
  const door = 3 + issue
  const rake = (i: number, j: number) => i > 11 && i < 15 ? 0.1 * (j - 3) : 0
  yield* g.cladding(
    s,
    us,
    vs,
    (i, j) => {
      if (i === 0) return { coat: j % 2 ? p.tungsten : trim, lift: 0.04 }
      const cabin = i >= 2 && i <= 11
      if (cabin && j === 3)
        return i === door || i === 9
          ? { coat: body, lift: 0.1, gap: 0.035 }
          : pressurePane(g, s, us, vs, i, j, rake, flightGlass.saloon)
      if (j === 4) return cabin && i % 4 === 2 ? undefined : { coat: stripe, lift: 0.06 }
      if (j === 0)
        return i > 2 && i < 10 && i % 2
          ? { coat: utility, lift: 0.1, edge: 0.026 }
          : { coat: trim, lift: 0.06 }
      if (cabin && i % 2 && j < 3) return { coat: body, lift: 0.075 }
      return { coat: j > 5 ? trim : body, lift: 0.07, edge: 0.024 }
    },
    frame,
    { lean: rake },
  )
  saloonReturns(g, s, us, vs, door, rake)
  nosecap(g, s, 9.84, 10.2, 10.45)
  mask(g, 10.44, -0.45, 1.12, 0.42)
  yield
  cockpit(
    g,
    [
      [4.4, 0.8, 0.1, 0.5, 1.85, 3],
      [5.6, 1.7, 0.66, 0.9, 1.75, 3.2],
      [7.2, 1.78, 0.82, 1.1, 1.45, 3.1],
      [8.4, 1.52, 0.62, 1.2, 1.05, 2.8],
      [9.25, 0.95, 0.12, 0.9, 0.42, 2.3],
    ],
    [6, 7.1, 8.1, 8.95],
    body,
    flightGlass.ferry,
  )
  for (const e of sides) {
    pod(g, 3.72, 5.354 * e, 1.486, e, stripe)
    pod(g, -5.781, 7.661 * e, 2.149, e, stripe)
    arm(g, 3.72, [3.7, 0.0, 2.3 * e], 5.354 * e, 1.486, e, 2.2)
    arm(g, -5.781, [-4.9, 0.2, 2.3 * e], 7.661 * e, 2.149, e, 3.6)
    nozzle(g, -8.9, 0.55, 0.98 * e, 0.84)
    fin(g, -6.6, 1.55, 1.55 * e, e, 0.62, 2.8)
    // Fairings for the landing gear, closed in flight.
    const gear = hull([
      [-3.6, 0.05, 0.05, 0.05, 0, 2.4],
      [-2.6, 0.42, 0.42, 0.4, 0, 2.8],
      [1.6, 0.46, 0.46, 0.42, 0, 3],
      [2.8, 0.05, 0.05, 0.05, 0.05, 2.4],
    ])
    const low: Surface = { at: (u, v) => add(gear.at(u, v), [0, -1.05, 2.12 * e]), out: gear.out }
    if (g.fine) g.skin(low, frame, [-3.6, 2.8])
    g.clad(
      low,
      [-3.56, -2.2, -0.4, 1.4, 2.76],
      [0, 0.18, 0.38, 0.5],
      (i, j) => ({ coat: j === 2 ? p.graphite : i === 1 ? body : trim, lift: 0.045 }),
      frame,
    )
    for (const x of [us[door] + 0.57, us[9] + 0.57]) {
      const { at, axes } = g.frame(s, x, e * 0.2)
      g.box(p.canopy, add(at, mul(axes[1], 0.1)), [0.42, 0.03, 0.42], 0.012, axes)
      const step = g.frame(s, x, e * 0.3)
      g.box(alloy, add(step.at, mul(step.axes[1], 0.1)), [0.8, 0.1, 0.12], 0.03, step.axes)
    }
    for (const x of [-4.3, -0.8, 2.6]) {
      const { at, axes } = g.frame(s, x, e * 0.247)
      g.box(p.warm, add(at, mul(axes[1], 0.075)), [0.34, 0.02, 0.05], 0.006, axes)
    }
    scoop(g, s, -5.2, e * 0.11, 2.6, 1.2, trim)
    jets(g, s, 9.3, e * 0.24)
    jets(g, s, -7.9, e * 0.12)
    yield
  }
  g.box(p.graphite, [-3, 2.42, 0], [2.6, 0.24, 1.1], 0.09)
  for (let i = 0; i < 2; i++) {
    g.turn(
      alloy,
      [-3.6 + i * 1.2, 2.54, 0],
      [
        [0, 0.45],
        [0.06, 0.47],
        [0.1, 0.42],
        [0.02, 0.38],
        [0.02, 0.001],
      ],
      g.fine ? 28 : 12,
      upright,
    )
  }
  eyeball(g, [8.7, -1.12, 0], 0.27)
  chin(g, s, 9.3, 0.33, 1.2)
  blade(g, s, 2.2, 0, 0.6)
  blade(g, s, -5.4, 0, 0.75)
  blade(g, s, 5, 0.5, 0.5)
}

/** A freight box with corrugated walls, corner castings and lock bars. */
function crate(g: Airframe, at: V, [l, h, w]: V, s: number, coat: Coating) {
  g.box(coat, at, [l - 0.12, h - 0.12, w - 0.12], 0.05)
  const [x, y, z] = at
  for (const a of sides)
    for (const b of sides) {
      g.beam(
        coat,
        [x - l / 2, y + (b * h) / 2 - b * 0.08, z + (a * w) / 2 - a * 0.08],
        [x + l / 2, y + (b * h) / 2 - b * 0.08, z + (a * w) / 2 - a * 0.08],
        0.17,
        0.17,
        0.03,
      )
      g.beam(
        coat,
        [x + a * (l / 2 - 0.08), y - h / 2, z + (b * w) / 2 - b * 0.08],
        [x + a * (l / 2 - 0.08), y + h / 2, z + (b * w) / 2 - b * 0.08],
        0.17,
        0.17,
        0.03,
      )
      if (g.fine)
        for (const c of sides)
          g.box(
            alloy,
            [x + (a * l) / 2 - a * 0.1, y + (b * h) / 2 - b * 0.1, z + (c * w) / 2 - c * 0.1],
            [0.26, 0.24, 0.26],
            0.03,
          )
    }
  if (!g.fine) return
  const n = Math.round((l - 0.5) / 0.29)
  for (let i = 0; i < n; i++) {
    const a = x - (l - 0.5) / 2 + ((i + 0.5) * (l - 0.5)) / n
    g.box(coat, [a, y, z + s * (w / 2 - 0.05)], [0.15, h - 0.36, 0.1], 0.035)
    g.box(coat, [a, y - h / 2 + 0.05, z], [0.15, 0.08, w - 0.36], 0.03)
  }
  for (const e of sides) {
    for (const k of [-0.3, -0.12, 0.12, 0.3])
      g.pipe(
        p.steel,
        [x + e * (l / 2 - 0.02), y - h * 0.44, z + k * w],
        [x + e * (l / 2 - 0.02), y + h * 0.44, z + k * w],
        0.03,
        8,
      )
    g.box(p.ecru, [x + e * (l / 2 - 0.04), y + h * 0.22, z + s * w * 0.21], [0.03, 0.3, 0.42], 0.006)
  }
}

function* heavy(g: Airframe, issue: number): Slices<void> {
  // A crane: the crew sits ahead of a deep spine, the load hangs below it.
  const s = hull([
    [-9, 1.1, 0.75, 0.55, 1.15, 3.6, 3.6],
    [-7, 1.6, 0.92, 0.65, 1.15, 4, 4],
    [-1, 1.65, 0.92, 0.65, 1.18, 4.4, 5],
    [4.3, 1.65, 0.92, 0.7, 1.15, 4, 4.4],
    [5.6, 1.95, 1.1, 1.7, 0.95, 3.6, 3.8],
    [7.8, 1.95, 0.95, 2.0, 0.62, 3.3, 3.6],
    [9.1, 1.68, 0.56, 1.66, 0.24, 3.2, 3.4],
    [9.7, 1.48, 0.42, 1.42, 0.08, 3.2, 3.6],
    [10.02, 1.34, 0.33, 1.26, 0, 3.2, 3.6],
    [10.16, 1.08, 0.24, 0.98, -0.04, 3, 3.2],
    [10.22, 0.68, 0.14, 0.6, -0.08, 2.8, 2.8],
    [10.24, 0.34, 0.07, 0.3, -0.1, 2.4, 2.4],
    [10.25, 0.01, 0.01, 0.01, -0.1, 2, 2],
  ])
  if (g.fine) g.skin(s, frame, [-9, 10.25])
  yield
  g.skin(
    hull([
      [-9.03, 0.2, 0.1, 0.1, 1.15, 3],
      [-9, 1.07, 0.72, 0.52, 1.15, 3],
    ]),
    frame,
    [-9.03, -9],
  )
  const us = [-8.96, -7.5, -5.7, -4.1, -2.2, -0.3, 1.4, 3.3, 4.9, 5.9, 6.9, 7.9, 8.8, 9.62]
  const vs = [0, 0.075, 0.15, 0.225, 0.26, 0.345, 0.425, 0.5]
  const rake = (i: number, j: number) => i > 1 && i < 12 ? 0.1 * (i % 2 ? j - 1.5 : 1.5 - j) : 0
  yield* g.cladding(
    s,
    us,
    vs,
    (i, j) => {
      const front = i > 7
      if (!front && j > 3) return undefined
      if (j === 0) return i % 3 === 2 ? undefined : { coat: i % 2 ? utility : trim, lift: 0.07 }
      // Panes by the pilots' feet show them the load and the ground.
      if (i > 8 && i < 12 && (j === 4 || (j === 5 && i > 9)))
        return pressurePane(g, s, us, vs, i, j, rake, flightGlass.lookout)
      if (j === 3) return { coat: front ? stripe : trim, lift: 0.06 }
      if (j === 1 && (i === 3 || i === 6)) return undefined
      return { coat: j > 4 ? trim : body, lift: 0.08, edge: 0.026 }
    },
    frame,
    { lean: rake },
  )
  nosecap(g, s, 9.64, 10, 10.25)
  mask(g, 10.24, -0.42, 1.08, 0.5)
  yield
  cockpit(
    g,
    [
      [4.8, 0.8, 0.12, 0.5, 1.7, 3],
      [5.8, 1.55, 0.95, 0.9, 1.6, 3.4],
      [7.3, 1.62, 1.08, 1.1, 1.35, 3.2],
      [8.55, 1.42, 0.64, 1.3, 0.95, 2.9],
      [9.45, 0.85, 0.06, 0.9, 0.15, 2.3],
    ],
    [6.1, 7.2, 8.25, 9.1],
    body,
    flightGlass.lighter,
  )
  for (const e of sides) {
    const z = 2.06 * e,
      keel = 3.05 * e
    nozzle(g, -8.4, 0.62, 1.95 * e, 0.8)
    const housing = hull([
      [-8.5, 0.82, 0.8, 0.8, 0, 2.4],
      [-7, 0.92, 0.9, 0.86, 0, 2.6],
      [-5.6, 0.7, 0.72, 0.6, 0.05, 2.6],
      [-4.8, 0.1, 0.1, 0.1, 0.1, 2.4],
    ])
    const engine: Surface = {
      at: (u, v) => add(housing.at(u, v), [0, 0.62, 1.95 * e]),
      out: housing.out,
    }
    if (g.fine) g.skin(engine, frame, [-8.5, -4.8])
    g.clad(
      engine,
      [-8.46, -7.6, -6.3, -4.84],
      span(0, 1, 6),
      (i) => ({ coat: i ? body : p.tungsten, lift: 0.05 }),
      frame,
      { mirror: false },
    )
    // Longerons and the truss that carries the load.
    g.beam(p.graphite, [-7.2, 0.95, z], [6, 1.0, z], 0.44, 0.4, 0.07)
    g.beam(trim, [-6.7, 0.06, keel], [5.6, 0.06, keel], 0.4, 0.3, 0.07)
    for (let j = 0; j < 8; j++) {
      const a = -6.4 + j * 1.45
      const top: V = [a, 0.95, z],
        low: V = [a + 0.72, 0.08, keel],
        next: V = [a + 1.45, 0.95, z]
      g.beam(alloy, top, low, 0.15, 0.2, 0.03)
      g.beam(body, low, next, 0.15, 0.2, 0.03)
      if (!g.fine) continue
      for (const q of [top, low]) g.box(p.graphite, q, [0.46, 0.5, 0.46], 0.07)
      for (const k of [-0.13, 0.13])
        g.pipe(p.steel, add(low, [k, 0, e * 0.13]), add(low, [k, 0, e * 0.25]), 0.05, 6)
    }
    g.hose(
      p.copper,
      [
        [-6.6, 1.28, z],
        [-3, 1.26, z],
        [1, 1.28, z],
        [5.4, 1.3, z],
      ],
      0.06,
    )
    g.hose(
      p.rubber,
      [
        [-6.6, 1.3, z - 0.15 * e],
        [-3, 1.3, z - 0.15 * e],
        [1, 1.3, z - 0.15 * e],
        [5.4, 1.32, z - 0.15 * e],
      ],
      0.08,
    )
    if (issue === 1) {
      flask(g, [-0.6, -1.62, 1.68 * e], 11.6, 1.42, body, 5)
      for (const x of [-4.4, 3.2]) g.beam(alloy, [x, -0.3, 1.9 * e], [x, 0.5, 1.9 * e], 0.5, 0.4, 0.07)
    } else {
      const n = issue === 0 ? 3 : 4,
        w = 12 / n
      for (let j = 0; j < n; j++) {
        const x = -6.6 + w * (j + 0.5)
        crate(
          g,
          [x, -1.66, 1.68 * e],
          [w - 0.14, 2.9, 2.9],
          e,
          j % 2 ? (issue ? trim : utility) : issue ? stripe : body,
        )
        for (const k of sides) {
          g.box(p.graphite, [x + k * w * 0.36, -0.13, 2.5 * e], [0.34, 0.24, 0.42], 0.05)
          g.pipe(
            p.steel,
            [x + k * w * 0.36, -0.2, 2.5 * e],
            [x + k * w * 0.36, 0.06, 2.9 * e],
            0.07,
            10,
          )
        }
      }
    }
    for (const end of sides) {
      const x = end * 5.962 - 0.38,
        at = x + end * 0.77
      const root = hull([
        [-1.5, 0.3, 0.2, 0.2, 0, 2.6],
        [-0.9, 0.52, 0.5, 0.44, 0, 2.8],
        [0.9, 0.52, 0.5, 0.44, 0, 2.8],
        [1.5, 0.3, 0.2, 0.2, 0, 2.6],
      ])
      const knuckle: Surface = { at: (u, v) => add(root.at(u, v), [x, 0.55, 2.95 * e]), out: root.out }
      if (g.fine) g.skin(knuckle, frame, [-1.5, 1.5])
      g.clad(
        knuckle,
        [-1.46, -0.5, 0.5, 1.46],
        [0, 0.2, 0.5],
        () => ({ coat: body, lift: 0.05 }),
        frame,
      )
      arm(g, at, [x, 0.55, 3.25 * e], 7.55 * e, 1.981, e, 2.5)
      pod(g, at, 7.55 * e, 1.981, e, stripe)
      // Legs with a sprung foot. The crane stands over its load.
      const hip: V = [x, 0.1, 3.38 * e],
        foot: V = [x, -3.02, 3.55 * e]
      g.beam(p.graphite, hip, add(mul(hip, 0.45), mul(foot, 0.55)), 0.34, 0.3, 0.06)
      g.pipe(p.nickel, add(mul(hip, 0.45), mul(foot, 0.55)), foot, 0.1, 14)
      g.turn(
        p.tungsten,
        foot,
        [
          [-0.1, 0.36],
          [0, 0.4],
          [0.08, 0.36],
          [0.16, 0.16],
          [0.3, 0.14],
        ],
        g.fine ? 22 : 10,
        upright,
      )
      g.pipe(p.steel, add(hip, [0.55, 0.1, 0]), add(foot, [0.04, 1.25, 0]), 0.06, 10)
    }
    fin(g, -6.6, 1.25, 1.5 * e, e, 0.55)
    scoop(g, engine, -5.75, e * 0.06, 1.9, 0.95, trim)
    jets(g, s, 9.2, e * 0.23)
    for (const x of [-3.15, 2.35]) {
      const { at, axes } = g.frame(s, x, e * 0.112)
      g.box(alloy, add(at, mul(axes[1], 0.05)), [1.1, 0.2, 0.42], 0.06, axes)
    }
    yield
  }
  for (const x of [-4.9, 0.5, 5.7]) grille(g, s, x, 0, 0.9, 0.7, 7)
  // The hoist between the spine and the load.
  if (g.fine) {
    g.band(p.tungsten, [-0.6, 0.35, 0], -0.7, 0.7, 0.34, 0, 0.05, 28)
    for (const x of [-1.35, 0.15]) g.box(alloy, [x, 0.4, 0], [0.16, 0.9, 0.9], 0.06)
  }
  eyeball(g, [8.6, -0.95, 0], 0.28)
  chin(g, s, 9.25, 0.42, 1.1)
  blade(g, s, 3.9, 0, 0.6)
  blade(g, s, -6.4, 0, 0.8)
}

/** One craft of the fleet. `fine` is for close views. */
export function* liftCraft(role: AirLane['fleet'], issue: number, fine = true): Slices<Airframe> {
  const g = new Airframe(fine)
  if (role === 'lighter') yield* heavy(g, issue)
  else if (role === 'ferry') yield* regional(g, issue)
  else yield* survey(g, issue)
  return g
}
