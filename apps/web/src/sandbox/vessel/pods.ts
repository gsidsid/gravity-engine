import { type Shell, type V, type Coating, add, mul, along, tau, Y } from './geometry'
import { flightPaint as p } from './finish'
import { type Skin, pressure, region, skin, trace, outward } from './skin'
import { pressureBody, resolveHull, ramp, mix, type HullShape } from './shape'
import { bay } from './hull'

export type Pod = 'freight' | 'tanker' | 'survey'

function lid(g: Shell, s: number, socket: Skin, pod: Pod) {
  // The entire insert sits inside a curved socket. All variants share its
  // tapered coaming, pairs of capture shoes and pressure gasket.
  const bayNormal = outward(s, 0.473)
  skin(g, p.carbon, socket, bayNormal, 26, 12, { depth: -0.17 })
  for (const u of [0, 1]) {
    const end = region(socket, [u ? 0.956 : 0, u ? 1 : 0.044, 0, 0.942])
    skin(g, p.graphite, end, bayNormal, 3, 12, { depth: -0.016 })
    trace(g, p.nickel, (v) => end(u ? 0.322 : 0.678, 0.94 * v), 0.019, 11)
  }
  skin(g, p.tungsten, region(socket, [0.034, 0.966, 0.856, 0.939]), bayNormal, 25, 2, { depth: -0.016 })
  trace(g, p.steel, (t) => socket(0.061 + 0.882 * t, 0.882), 0.036, 25)
  for (const t of [0.107, 0.358, 0.689, 0.851]) {
    const latch = region(socket, [t, t + 0.049, 0.774, 0.967])
    skin(g, p.graphite, latch, bayNormal, 3, 4, { depth: 0.036 })
    skin(
      g,
      t === 0.689 ? p.bronze : p.zinc,
      region(latch, [0.137, 0.789, 0.087, 0.916]),
      bayNormal,
      3,
      4,
      { depth: 0.066 },
    )
    trace(g, p.polished, (v) => latch(0.321, 0.099 + v * 0.83, 0.099), 0.033, 4)
  }
  const roof = region(socket, [0.039, 0.961, 0, 0.849])
  const blister: Skin = (u, v, d = 0) => {
    const r = ramp(0, 0.378, u) ** 0.633 * ramp(1, 0.742, u) ** 0.429
    const arc = Math.sin(v * Math.PI)
    const depth =
      pod === 'freight'
        ? 0.113 * r * (1 - v * v)
        : pod === 'tanker'
          ? 1.264 * r * arc ** 0.716
          : 0.213 * r * (1 - v * v)
    return roof(u, v, d + depth)
  }
  const spans = [0, 0.117, 0.481, 0.836, 1]
  const rows =
    pod === 'tanker' ? [0, 0.043, 0.263, 0.498, 0.783, 0.942, 1] : [0, 0.051, 0.367, 0.793, 1]
  for (let j = 1; j < rows.length; j++)
    for (let i = 1; i < spans.length; i++) {
      const panel = region(blister, [spans[i - 1], spans[i], rows[j - 1], rows[j]])
      let m: Coating
      if (pod === 'freight')
        m =
          j === 1
            ? p.graphite
            : j === 4
              ? p.grey
              : j === 2
                ? p.tile
                : s > 0 && i === 3
                  ? p.newTile
                  : p.ice
      else if (pod === 'tanker')
        m =
          j === 1 || j === 6
            ? p.graphite
            : i === 4
              ? p.foil
              : i === 1
                ? p.steel
                : j === 2
                  ? p.grey
                  : p.porcelain
      else m = j === 1 || j === 4 ? p.graphite : i === 4 ? p.steel : p.solar
      skin(
        g,
        m,
        panel,
        bayNormal,
        Math.ceil(30 * (spans[i] - spans[i - 1])),
        Math.ceil(18 * (rows[j] - rows[j - 1])),
        { seam: true },
      )
    }
  if (pod === 'tanker') {
    for (const u of [0.118, 0.179, 0.47, 0.777, 0.832]) {
      const rim = region(blister, [u - 0.008, u + 0.008, 0.02, 0.972])
      skin(g, u === 0.179 ? p.amber : p.steel, rim, bayNormal, 2, 18, { depth: 0.04 })
      trace(g, p.polished, (v) => rim(0.061, v, 0.053), 0.017, 21)
    }
  }
  if (pod === 'survey') {
    for (let j = 0; j < 18; j++) {
      const u = 0.079 + 0.045 * j
      trace(g, j % 4 ? p.steel : p.bronze, (v) => blister(u, mix(0.053, 0.782, v), 0.019), 0.013, 11, 4)
    }
  }
  if (pod === 'freight') {
    const belt = region(blister, [0.139, 0.811, 0.728, 0.783])
    skin(g, p.vermilion, belt, bayNormal, 17, 2, { depth: 0.023 })
    for (const t of [0.081, 0.823]) {
      const handle = region(blister, [t, t + 0.083, 0.067, 0.287])
      skin(g, p.graphite, handle, bayNormal, 4, 4, { depth: 0.023, seam: true })
      trace(g, p.zinc, (v) => handle(0.472, 0.171 + v * 0.618, 0.061), 0.044, 5)
    }
    const lock = region(blister, [0.427, 0.543, 0.223, 0.55])
    skin(g, p.grey, lock, bayNormal, 3, 7, { depth: 0.031, seam: true })
    trace(g, p.graphite, (v) => lock(0.611, 0.126 + v * 0.736, 0.061), 0.042, 6)
    trace(g, p.zinc, (v) => lock(0.317, 0.126 + v * 0.736, 0.061), 0.031, 6)
  }
  const sign = region(blister, [0.203, 0.423, 0.453, 0.64])
  skin(g, p.ice, (u, v, d) => sign(u, s > 0 ? v : 1 - v, d), bayNormal, 12, 6, {
    mark: { row: pod === 'freight' ? 3 : pod === 'tanker' ? 4 : 5 },
    depth: 0.042,
  })
}

function survey(g: Shell, point: V) {
  const axis = along([0, 0, 0], [0.327, 0.933, 0.17])
  const dish = add(point, [0.227, 1.368, 0])
  const a = add(point, [0.771, 0.283, 0]),
    b = add(point, [-0.321, 0.983, 0])
  const axle = along([0, 0, 0], [0, 0, 1])
  for (const [q, r] of [
    [a, 0.329],
    [b, 0.214],
  ] as const) {
    g.band(p.graphite, q, -0.612, 0.612, r, 0, 0.033, 16, axle)
    for (const s of [-1, 1])
      g.pipe(p.bronze, add(q, [0, 0, 0.58 * s]), add(q, [0, 0, 0.648 * s]), r * 0.61, 11)
  }
  g.pipe(p.carbon, add(a, [0, -0.648, 0]), a, 0.373, 16)
  for (const s of [-1, 1]) {
    const off: V = [0, 0, 0.491 * s]
    g.pipe(p.steel, add(a, off), add(b, off), 0.117, 9)
    g.pipe(p.ice, add(b, off), add(dish, mul(off, 0.397)), 0.116, 9)
    const hinge = mul(off, 0.551)
    g.pipe(p.tungsten, add(a, hinge), add(dish, hinge), 0.073, 9)
    g.pipe(p.nickel, add(add(a, hinge), [-0.392, 0.906, 0]), add(dish, hinge), 0.085, 9)
  }
  g.band(p.foil, dish, -0.331, 0.003, 0.617, 0, 0.046, 28, axis)
  g.turn(
    p.ice,
    dish,
    [
      [-0.127, 0.426],
      [-0.061, 0.812],
      [0.11, 1.061],
      [0.192, 1.283],
      [0.267, 1.289],
      [0.26, 1.176],
      [0.114, 0.862],
      [0.061, 0.522],
      [0.048, 0],
    ],
    36,
    axis,
  )
  g.band(p.polished, dish, 0.238, 0.269, 1.308, 1.262, 0, 36, axis)
  const receiver = add(dish, mul(axis[0], 0.86))
  for (let j = 0; j < 3; j++) {
    const a = (tau * j) / 3
    const at = add(
      add(dish, mul(axis[0], 0.251)),
      add(mul(axis[1], 1.19 * Math.cos(a)), mul(axis[2], 1.19 * Math.sin(a))),
    )
    g.pipe(p.steel, at, receiver, 0.024, 5)
  }
  g.band(p.graphite, receiver, -0.23, 0.032, 0.131, 0, 0.012, 16, axis)
  g.pipe(p.amber, receiver, add(receiver, mul(Y, 0.085)), 0.09, 8)
}

function bridge(g: Shell, point: V) {
  const axis = along([0, 0, 0], Y)
  g.band(p.tungsten, point, -0.133, 0.78, 0.327, 0, 0.046, 18, axis)
  g.band(p.copper, point, 0.461, 0.628, 0.372, 0, 0.023, 16, axis)
  // Separate thin tripod and two-fold receiving arrays. Keep antennas
  // above the pressure shell, clear of the outboard exhaust and controls.
  for (const s of [-1, 1]) {
    const guide = (u: number, h = 0, x = 0): V =>
      add(point, [-0.828 * u + x, 0.769 + 0.583 * u + h, 5.193 * s * u])
    const side: V = [0, 0, s]
    const ribs = [
      [-0.147, 0],
      [0.147, 0],
      [0, 0.197],
    ]
    for (const [x, h] of ribs) trace(g, p.steel, (t) => guide(t, h, x), 0.032, 5, 5)
    for (let i = 0; i < 14; i++) {
      const t = i / 14,
        v = (i + 1) / 14
      const side = i % 2 ? 1 : -1
      g.pipe(p.tungsten, guide(t, 0, -0.147 * side), guide(v, 0.197), 0.024, 5)
      g.pipe(p.nickel, guide(t, 0, 0.147 * side), guide(v, 0.197), 0.019, 5)
      if (i % 2 === 0) g.pipe(p.steel, guide(t, 0, -0.149), guide(t, 0, 0.149), 0.036, 6)
    }
    for (const t of [0.336, 0.706]) {
      const pos = guide(t, 0.099)
      g.pipe(p.copper, add(pos, mul(side, -0.047)), add(pos, mul(side, 0.047)), 0.198, 9)
    }
    // Photovoltaic louvers are canted toward the sky.
    for (const sign of [-1, 1]) {
      const frame: Skin = (u, v) =>
        guide(mix(0.201, 0.969, v), 0.096 + u * 0.137, sign * (0.156 + u * 0.681))
      skin(g, p.solar, frame, Y, 2, 16)
      skin(g, p.carbon, (u, v) => add(frame(u, v), [0, -0.04, 0]), mul(Y, -1), 2, 16)
      for (let j = 0; j <= 8; j++)
        trace(g, j % 4 ? p.steel : p.polished, (t) => frame(t, j / 8), 0.017, 2, 5)
      trace(g, p.zinc, (t) => frame(1, t), 0.033, 3)
    }
    g.pipe(p.nickel, guide(0.989, 0.09), guide(1.133, 0.09), 0.043, 9, 0.018)
    g.pipe(p.lamp, guide(1.108, 0.09), guide(1.124, 0.09), 0.047, 8)
  }
}

export function moduleShell(g: Shell, pod: Pod, input?: Partial<HullShape>) {
  const profile = pressureBody(resolveHull(input))
  for (const s of [-1, 1]) lid(g, s, bay(pressure(profile, s)), pod)
  if (pod === 'survey') {
    survey(g, pressure(profile, 1)(1.137, 0))
    bridge(g, pressure(profile, 1)(-2.717, 0))
  }
}
