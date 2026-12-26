// A matched pair of dry-cooling coils, plenum and speed controller.
// The common run includes a removable filter cage and two insulated
// service rails. All dimensions, right down to the stair pitch, are
// independent of the size and aspect ratio of the supporting building.
import { X, Y, Z, type Coating, type Shell, type V } from '../vessel/geometry'
import { brass, white, steel, nav, lantern, graphite, up, sides, type Region } from './engineering'

export const step = 9.52
export const coolingVents = [-2.47, 0.107] as const
const span: V = [step, 2.16, 7.2]
const guard: Coating = [0xa7abad, 0.374, 21],
  dark: Coating = [0x313c40, 0.548, 22],
  shell: Coating = [0x6f8082, 0.567, 15],
  zinc: Coating = [0xb4b8b7, 0.347, 21],
  amber: Coating = [0xe69729, 0.461, 17],
  black: Coating = [0x1b292b, 0.62, 22]

export const roof = {
  name: 'Dry cooling plant',
  size: span,
  draw(g: Shell, style: Region) {
    const frame = style === 'ice' ? white : style === 'badlands' ? brass : steel
    // The weather curb reaches 130 mm below the deck into the insulation.
    g.box(graphite, [0, 0.205, 0], [8.06, 0.41, 3.38])
    g.loft(shell, [
      [-3.974, 0.741, 1.473, 0.138, 1.151],
      [3.976, 0.741, 1.473, 0.138, 1.151],
    ])
    g.box(dark, [-1.172, 1.859, 0], [5.37, 0.23, 2.782])
    g.box(frame, [2.704, 1.168, 0], [2.198, 1.52, 2.973])
    for (const s of sides) {
      g.box(black, [-1.111, 1.168, s * 1.443], [5.488, 1.21, 0.237])
      g.box(frame, [-1.144, 1.819, s * 1.46], [5.561, 0.142, 0.297])
      g.box(frame, [-1.165, 0.498, s * 1.463], [5.691, 0.128, 0.249])
      g.box(steel, [s * 2.331, 0.332, 2.531], [4.651, 0.168, 1.39])
      g.box(guard, [s * 2.63, 0.323, -1.97], [1.246, 0.393, 0.994])
    }
    g.box(steel, [0.062, 0.447, -2.223], [9.141, 0.464, 0.73])
    g.box(graphite, [2.713, 1.145, 1.489], [1.713, 1.198, 0.148])
  },
}

function fans(g: Shell) {
  for (const x of coolingVents) {
    // Concentric inlet, hollow throat and removable radial guard.
    g.turn(
      steel,
      [x, 0, 0],
      [
        [1.946, 1.16],
        [2.049, 1.191],
        [2.103, 1.162],
        [2.103, 1.094],
        [1.967, 1.094],
      ],
      24,
      up,
    )
    g.turn(
      guard,
      [x, 0, 0],
      [
        [1.981, 0.143],
        [2.123, 0.182],
        [2.136, 0],
      ],
      12,
      up,
    )
    for (let j = 0; j < 8; j++) {
      const angle = (j * Math.PI) / 8,
        cs = Math.cos(angle),
        sn = Math.sin(angle)
      g.box(guard, [x, 2.121, 0], [2.287, 0.033, 0.031], 0, [[cs, 0, -sn], Y, [sn, 0, cs]])
      if (j % 2 === 0)
        g.box(shell, [x, 2.022, 0], [2.066, 0.036, 0.206], 0, [[cs, 0, -sn], Y, [sn, 0, cs]])
    }
    for (const radius of [0.412, 0.806])
      g.turn(
        guard,
        [x, 0, 0],
        [
          [2.102, radius],
          [2.125, radius],
          [2.131, radius - 0.023],
        ],
        20,
        up,
      )
  }
  g.box(dark, [2.712, 1.937, 0], [1.786, 0.061, 2.361])
  for (let j = 0; j < 12; j++) g.box(steel, [2.71, 1.984, -1.037 + j * 0.19], [1.641, 0.067, 0.093])
}

function manifold(g: Shell, style: Region) {
  const material = style === 'ice' ? white : style === 'badlands' ? brass : zinc
  // Fixed flanges adjoin when two units share a bank. The end of a
  // single module receives the same isolating plate as the next valve.
  for (const s of sides) {
    g.box(steel, [s * 2.597, 0.311, -2.746], [0.38, 0.411, 1.097])
    g.box(guard, [s * 2.597, 0.574, -2.746], [0.31, 0.111, 1.242])
    g.box(amber, [s * 2.597, 0.874, -2.428], [0.287, 0.679, 0.142])
    g.box(dark, [s * 2.597, 1.225, -2.428], [0.478, 0.119, 0.288])
  }
  for (let i = 0; i < 2; i++) {
    const z = -2.417 - i * 0.673,
      r = i ? 0.107 : 0.179,
      y = i ? 0.687 : 0.846
    g.pipe(material, [-4.76, y, z], [4.76, y, z], r, 10)
    for (const s of sides) {
      const x = (i ? 1.731 : 2.844) * s
      g.pipe(material, [x, y, z], [x, y, -1.284], r, 9)
      g.turn(
        guard,
        [x, y, -1.82],
        [
          [-0.036, r * 1.22],
          [0.036, r * 1.22],
        ],
        9,
        [Z, X, Y],
      )
      for (const offset of [2.608, 4.661]) {
        const edge = s * offset
        g.turn(
          steel,
          [edge, y, z],
          [
            [-0.069, r],
            [-0.056, r + 0.044],
            [0.056, r + 0.044],
            [0.069, r],
          ],
          9,
        )
      }
    }
  }
  g.turn(
    amber,
    [2.61, 1.329, -2.427],
    [
      [-0.027, 0.233],
      [0.027, 0.233],
      [0.027, 0.192],
      [-0.027, 0.192],
      [-0.027, 0.233],
    ],
    16,
    up,
  )
  for (const s of sides)
    g.beam(steel, [2.447, 1.337, -2.427 - s * 0.156], [2.751, 1.337, -2.427 + s * 0.156], 0.042)
}

function catwalk(g: Shell) {
  // The gangway continues into the adjacent unit. Each access gate
  // leaves an opening for a two-riser stair. No fence across the stairs.
  g.box(steel, [0, 0.296, 2.093], [step, 0.149, 0.262])
  g.box(steel, [0, 0.289, 3.16], [step, 0.142, 0.182])
  g.box(dark, [0, 0.394, 2.521], [step, 0.061, 1.317])
  for (let j = 0; j < 9; j++) g.box(zinc, [0, 0.431, 1.981 + 0.137 * j], [step, 0.037, 0.064])
  for (let j = -4; j <= 4; j++) g.box(steel, [j * 1.11, 0.421, 2.533], [0.039, 0.041, 1.33])
  for (let i = 0; i <= 5; i++) {
    const x = -3.511 + i * 1.609
    g.box(steel, [x, 0.187, 3.187], [0.248, 0.367, 0.269])
    g.box(zinc, [x, 0.862, 3.19], [0.084, 1.361, 0.083])
    g.box(amber, [x, 0.596, 3.19], [0.094, 0.38, 0.094])
  }
  for (const y of [0.986, 1.521]) g.pipe(guard, [-3.562, y, 3.19], [4.76, y, 3.19], 0.036, 7)
  for (const s of sides) g.box(steel, [-4.078 + s * 0.454, 0.268, 3.296], [0.082, 0.364, 0.584])
  for (let i = 0; i < 2; i++) {
    const z = 3.464 - 0.248 * i,
      y = 0.227 + i * 0.114
    g.box(guard, [-4.078, y, z], [0.88, 0.061, 0.219])
    g.box(amber, [-4.078, y + 0.029, z + 0.071], [0.858, 0.018, 0.043])
  }
  g.box(guard, [3.764, 1.78, 1.674], [0.197, 0.216, 0.491], 0.016)
  g.box(lantern, [3.767, 1.641, 1.779], [0.143, 0.056, 0.226])
}

export const filters = {
  name: 'Intake guards, hydraulic rail and maintenance gangway',
  size: span,
  draw(g: Shell, style: Region) {
    fans(g)
    catwalk(g)
    manifold(g, style)
    for (const s of sides) {
      for (let i = 0; i < 7; i++)
        g.box(guard, [-1.146, 0.719 + 0.153 * i, s * 1.536], [5.288, 0.044, 0.16])
      for (const x of [-3.827, -2.081, -0.366, 1.511])
        g.box(steel, [x, 1.162, s * 1.589], [0.081, 1.33, 0.111])
      g.box(zinc, [2.681, 0.955, s * 1.568], [1.491, 0.72, 0.1])
      g.box(steel, [3.283, 1.241, s * 1.631], [0.066, 0.414, 0.112])
      g.box(black, [2.523, 1.486, s * 1.607], [1.071, 0.211, 0.076])
      g.box(nav, [2.906, 1.49, s * 1.651], [0.147, 0.116, 0.043])
    }
  },
}

type Edge = [nx: number, nz: number, offset: number]
type Outline = { x: number; z: number; hx: number; hz: number; top: number; edges: Edge[] }
export type Roof = Outline & { above: Outline[] }

// A single exposed roof can cover several tessellation triangles. Recover
// their complete outline, so equipment cannot sit astride a cut corner.
// A projection of each upper surface also rules out buried plant rooms.
export function roofPlanes({ pos, norm, idx }: Shell, radius: number): Roof[] {
  const surfaces: Outline[] = [],
    planes: Roof[] = []
  for (let k = 0; k < idx.length;) {
    const id = idx[k]
    let next = k + 3
    while (next < idx.length && idx[next] === id) next += 3
    const n = (next - k) / 3 + 2
    k = next
    if (norm[3 * id + 1] < 0.001 || n > 12) continue
    let left = Infinity,
      right = -Infinity,
      front = Infinity,
      back = -Infinity
    let top = -Infinity,
      bottom = Infinity,
      cx = 0,
      cz = 0
    const edges: Edge[] = []
    for (let i = 0; i < n; i++) {
      const a = (id + i) * 3,
        b = (id + ((i + 1) % n)) * 3
      const x = pos[a] / radius,
        z = pos[a + 2] / radius,
        y = 0.5 + (0.5 * pos[a + 1]) / radius
      left = Math.min(left, x)
      right = Math.max(right, x)
      front = Math.min(front, z)
      back = Math.max(back, z)
      top = Math.max(top, y)
      bottom = Math.min(bottom, y)
      cx += x / n
      cz += z / n
      const nx = z - pos[b + 2] / radius,
        nz = pos[b] / radius - x
      edges.push([nx, nz, nx * x + nz * z])
    }
    for (const e of edges)
      if (e[0] * cx + e[1] * cz < e[2]) {
        e[0] *= -1
        e[1] *= -1
        e[2] *= -1
      }
    const surface = {
      x: (left + right) * 0.5,
      z: (front + back) * 0.5,
      hx: (right - left) * 0.5,
      hz: (back - front) * 0.5,
      top,
      edges,
    }
    surfaces.push(surface)
    if (top > 0.18 && top < 0.997 && top - bottom < 0.00001 && surface.hx > 0.034 && surface.hz > 0.025)
      planes.push({ ...surface, above: [] })
  }
  for (const p of planes)
    p.above = surfaces.filter(
      (q) =>
        q.top > p.top + 0.0001 &&
        Math.abs(q.x - p.x) < q.hx + p.hx &&
        Math.abs(q.z - p.z) < q.hz + p.hz,
    )
  return planes.sort((a, b) => b.top - a.top || b.hx * b.hz - a.hx * a.hz)
}

function exposed(p: Roof, x: number, z: number, u: number, v: number) {
  for (const [a, b, c] of p.edges)
    if (a * x + b * z < c + Math.abs(a) * u + Math.abs(b) * v) return false
  // Separating axes for the equipment rectangle and every overhead face.
  for (const q of p.above) {
    if (Math.abs(x - q.x) > u + q.hx || Math.abs(z - q.z) > v + q.hz) continue
    if (!q.edges.some(([a, b, c]) => a * x + b * z < c - Math.abs(a) * u - Math.abs(b) * v))
      return false
  }
  return true
}

// Choose a connected run. The stairs face a clear access strip, with
// room for duct work on the back. Never stretch a short row to fit.
export function thermalRun(
  p: Roof,
  w: number,
  d: number,
  limit: number,
  reserved: readonly V[] = [],
  base = 0,
) {
  const depth = p.hz * d - span[2] / 2 - 1.17
  const count = Math.min(15, Math.floor((2 * p.hx * w - 1.47) / step))
  if (count < 1 || depth < 0) return []
  let best: [number, number][] = []
  for (const shift of [-0.48, 0.39, 0, -0.94, 0.94]) {
    const b = p.z * d + depth * shift
    let strip: [number, number][] = []
    for (let i = 0; i < count; i++) {
      const a = p.x * w + step * (i - (count - 1) * 0.5)
      // Several independently modelled roof sections may overlap on
      // one physical level. Reserve the whole footprint including its
      // shared walkway before searching the next exposed strip.
      if (
        reserved.some(
          ([x, y, z]) =>
            Math.abs(y - base) < span[1] &&
            Math.abs(x - a) < step - 0.001 &&
            Math.abs(z - b) < span[2] + 0.53,
        ) ||
        !exposed(p, a / w, b / d, (step * 0.5 + 0.317) / w, (span[2] * 0.5 + 0.698) / d)
      ) {
        strip = []
        continue
      }
      strip.push([a, b])
      if (strip.length > best.length) best = strip
      if (strip.length >= limit) return strip
    }
  }
  return best
}
