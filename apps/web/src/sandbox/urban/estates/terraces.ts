import { roofPlan } from '../roofs'
import { setback } from './setbacks'
import { staffed } from './setbacks/allocations'
import { fit } from './setbacks/deck'
import { winterGarden } from './setbacks/gardens'
import { industrialTerrace } from '../../citykit/fabric/complex'
import { course } from '../../citykit/fabric/boundary'
import { parapet } from '../../citykit/fabric/cap'
import { rooftop } from './rooftops'
import { metal } from '../../port/metalwork'
import { tile } from '../../port/kit'
import { type Coating, type V, Y } from '../../vessel/geometry'
import { type Drawing, corner, roofline } from './drawing'
import { type Wing, type Crown, crowns } from './sections'

type Yard = [l: number, r: number, b: number, f: number]

// Find one continuous part of this roof outside all rising shafts,
// bridge foundations and neighbouring setbacks. The uncovered strips
// around it remain available for access and drainage.
function clear(site: Drawing, wing: Wing, k: number, y: number, margin = 0.93, winter = false) {
  const pad = 1.21 + 0.5 * k
  let spaces: Yard[] = [[wing[0] + pad, wing[1] - pad, wing[2] + pad, wing[3] - pad]]
  const avoid = (a: number, b: number, c: number, d: number) => {
    const next: Yard[] = []
    for (const [l, r, u, v] of spaces) {
      if (r <= a || l >= b || c >= v || d <= u) {
        next.push([l, r, u, v])
        continue
      }
      if (a - l > 3.1) next.push([l, a, u, v])
      if (r - b > 3.1) next.push([b, r, u, v])
      if (c - u > 3.1) next.push([l, r, u, c])
      if (v - d > 3.1) next.push([l, r, d, v])
    }
    spaces = next
  }
  for (const other of site.wings) {
    if (other === wing || other[5] <= y || other[4] >= y + 5.91) continue
    avoid(other[0] - margin, other[1] + margin, other[2] - margin, other[3] + margin)
  }
  // Occupied setbacks and single-span winter gardens share their roofs
  // with service plant. Keep the entire pad clear even under a sloped eave.
  if (site.index < 30 && (wing[5] < site.height || winter) && site.wings.includes(wing)) {
    for (const [x, z, py, u, v, turn] of roofPlan(16 + site.index)) {
      if (Math.abs(py - y) > 0.001) continue
      const a = (turn % 2 ? v : u) + 0.25,
        b = (turn % 2 ? u : v) + 0.25
      avoid(x - a, x + a, z - b, z + b)
    }
  }
  const area = ([a, b, c, d]: Yard) => (b - a) * (d - c)
  return spaces.sort((a, b) => area(b) - area(a))[0]
}

type Station = [across: number, height: number]

// Fabricate a section in the long direction of the available roof.
// The extrusion can be raked or chamfered in section, with its clerestory
// always facing the walk. Only the exterior has a skin.
export function fabrication(site: Drawing, plot: Yard, y: number) {
  const [l, r, b, f] = plot
  const x = (l + r) / 2,
    z = (b + f) / 2
  const c = r - l >= f - b ? site.lease.direction : 0,
    s = c === 0 ? site.lease.direction : 0
  const length = Math.max(r - l, f - b),
    width = Math.min(r - l, f - b)
  const { p, g } = site
  const t = g.g
  const point = (u: number, h: number, v: number): V => [x + c * u + s * v, y + h, z - s * u + c * v]
  const block = (m: Coating, u: number, h: number, v: number, a: number, d: number, b: number) => {
    t.box(m, point(u, h, v), c ? [a, d, b] : [b, d, a])
  }
  const press = (l: number, r: number, profile: Station[], m: Coating[], end: Coating, light = -1) => {
    const section = (a: number) => profile.map(([z, h]) => point(a, h, z))
    const left = section(l),
      right = section(r)
    if (profile[0][1] > 0) {
      const last = profile.length - 1
      t.face([left[0], right[0], right[last], left[last]], end, [0, -1, 0])
    }
    t.face(left, end, [-c, 0, s])
    t.face(right, end, [c, 0, -s])
    for (let i = 1; i < profile.length; i++) {
      const [a, h] = profile[i - 1],
        [b, k] = profile[i]
      const n: V = [s * (h - k), b - a, c * (h - k)]
      const q = [left[i - 1], right[i - 1], right[i], left[i]]
      if (light === i - 1) g.sheet(tile.ribbon, 0xffffff, q, n)
      else t.face(q, m[i - 1], n)
    }
  }
  return { point, press, block, length, width, p }
}

function pavilion(site: Drawing, yard: Yard, y: number, h: number, kind: Crown) {
  const { g, cold, hot, p, near, lod, lining, core } = site
  const { point, press, block, length, width } = fabrication(site, yard, y)
  const lantern = kind === 'lantern'
  const monitor = kind === 'monitor'
  const end = Math.min(length * 0.423, lantern ? 34 : 25)
  const v = Math.min(width * (monitor ? 0.376 : 0.323), 12.741)
  const o = width * 0.5 - v
  if (!lod) {
    press(
      -end,
      end,
      [
        [-v, 0],
        [-v, 0.748 * h],
        [v, h],
        [v, 0],
      ],
      [core, p.frame, p.glass],
      core,
    )
    return
  }
  // Narrow glass head over an opaque service base. A light well opens
  // the ridge of the lantern and continues down into the occupied floor.
  const light = lantern || monitor
  const lower = hot ? 0.464 : cold ? 0.596 : 0.36
  const ridge = light ? -0.217 * v : -0.642 * v
  press(
    -end,
    end,
    [
      [-v, -0.074],
      [-0.97 * v, h * 0.519],
      [ridge, h],
      [0.863 * v, h * (hot ? 0.91 : 0.844)],
      [v, h * 0.761],
      [v * 0.958, h * lower],
      [v * 0.922, -0.052],
    ],
    [core, p.flank, light ? p.glass : p.rib, hot ? lining : p.shell, p.glass, core],
    p.frame,
    4,
  )
  block(lining, 0, 0.365 * h, v * 0.949, 2 * end + 0.067, 0.116 * h, 0.21)
  if (!light) {
    // Over the veranda a narrower ventilating strip runs parallel to
    // the glazing. Both edges are held by the same folded crown.
    const far = h * (hot ? 0.91 : 0.844)
    const level = (v: number) => h + (far - h) * v
    const z = (q: number) => ridge + (0.863 * v - ridge) * q
    const a = 0.693 * end
    const panel = (t: number, v: number) => point(t, level(v) + h * 0.009, z(v))
    g.g.face([panel(-a, 0.38), panel(a, 0.38), panel(a, 0.781), panel(-a, 0.781)], p.glass, Y)
    for (const j of [0.38, 0.781]) g.g.beam(p.frame, panel(-a, j), panel(a, j), h * 0.034, 0.171)
    for (const q of [-a, 0, a]) g.g.beam(p.flank, panel(q, 0.36), panel(q, 0.789), h * 0.034, 0.168)
  }
  if (light) {
    const bars = near ? Math.ceil(end * 0.38) : Math.min(5, Math.ceil(end * 0.177))
    for (let i = 0; i <= bars; i++) {
      const q = -end + 0.172 + (i * (2 * end - 0.344)) / bars
      g.g.beam(
        cold ? p.shell : p.frame,
        point(q, h - 0.104, ridge),
        point(q, h * (hot ? 0.91 : 0.844) - 0.036, v * 0.879),
        0.187,
        0.283,
      )
    }
  }
  if (o > 2.67 && end > 5) {
    const z = v + o * 0.54
    // Protected edge gardens in the temperate streets. Ice settlements
    // grow under the glazing and use this strip as a snow catch.
    const bed = hot ? site.back : cold ? p.rib : metal.grit(0x586c4c)
    const b = Math.min(2.549, o * 0.677)
    block(p.frame, -0.117 * end, 0.216, z, end * 1.441, 0.467, b)
    block(
      bed,
      -0.137 * end,
      Math.min(0.521, h * 0.31),
      z,
      1.322 * end,
      Math.min(0.473, h * 0.38),
      b * 0.74,
    )
    if (near && h > 1.26) {
      for (let j = -1; j <= 1; j++) {
        const a = end * (0.321 * j + 0.153)
        block(p.rib, a, 0.372, -v - 0.387 * o, 2.478, 0.782, 0.914)
        block(lining, a, 0.778, -v - 0.387 * o, 2.551, 0.126, 0.954)
      }
    }
  }
}

function machinery(site: Drawing, yard: Yard, y: number, h: number, shed: boolean) {
  const { g, cold, hot, p, near, lod, lining, back, core } = site
  const { point, press, block, length, width } = fabrication(site, yard, y)
  const end = Math.min(length * 0.394, 21.741)
  const v = Math.min(width * 0.39, 9.85)
  if (!lod) {
    press(
      -end,
      end,
      [
        [-v, 0],
        [-v, 0.608 * h],
        [v * 0.703, h],
        [v, 0],
      ],
      [p.frame, back, core],
      p.flank,
    )
    return
  }
  if (shed && width > 9) {
    const n = width > 24 ? 3 : 2
    const span = (v * 2) / n
    for (let i = 0; i < n; i++) {
      const a = -v + i * span,
        b = a + span * 0.918
      press(
        -end,
        end,
        [
          [a, -0.076],
          [a, h * 0.286],
          [b - 0.142 * span, h],
          [b, h * 0.88],
          [b, h * 0.23],
          [b - 0.108, -0.081],
        ],
        [core, hot ? p.flank : p.rib, lining, p.glass, p.frame],
        back,
        3,
      )
    }
    return
  }
  // Roof air handling. The hot stack is shielded on its west side by
  // a taller shaft. The service end drops into a second, lower housing.
  const split = -0.219 * end,
    peak = near ? h - 0.263 : h
  press(
    -end,
    split,
    [
      [-v, -0.076],
      [-v, h * 0.71],
      [-v * 0.646, peak],
      [v * 0.778, peak],
      [v, h * 0.82],
      [v, -0.06],
    ],
    [back, p.frame, site.concrete, p.trim, core],
    p.flank,
  )
  press(
    split + 0.042,
    end,
    [
      [-v * 0.914, -0.072],
      [-v * 0.81, h * 0.474],
      [v * 0.721, h * 0.617],
      [v * 0.782, -0.063],
    ],
    [core, back, p.frame],
    core,
  )
  const colours = hot ? p.trim : cold ? p.shell : p.flank
  // Leave the circulation strip clear to reach the access side of the
  // riser. A flared metal cowl and dark grille sit above a boxed duct.
  if (end > 4 && h > 1.411) {
    const size = Math.min(2.422, v * 0.676, end * 0.258)
    const x = split + (end - split) * 0.293
    const z = v * 0.112
    block(core, x, h * 0.642, z, size * 1.83, h * 0.411, size * 1.73)
    block(p.flank, x, h * 0.831, z, size * 1.948, h * 0.119, size * 1.879)
    const y = 0.889 * h
    g.g.pipe(colours, point(x, y - 0.026, z), point(x, 0.989 * h, z), size * 0.775, 8, size * 0.834)
    const q = size * 0.521
    const top = (a: number, b: number) => point(x + q * a, 0.989 * h + 0.006, z + q * b)
    g.sheet(tile.turbine, 0xb1aaaa, [top(-1, -1), top(1, -1), top(1, 1), top(-1, 1)], Y)
  }
  const d = near ? 9 : 4
  for (let i = 0; i < d; i++) {
    const a = split + (end - split) * (0.518 + (0.429 * i) / (d - 1))
    g.g.beam(colours, point(a, 0.482 * h, -0.741 * v), point(a, 0.612 * h, 0.645 * v), 0.095, 0.128)
  }
  if (!near) return
  const x = (split - end) * 0.5
  block(core, x, h - 0.196, 0.057 * v, 0.586 * end, 0.251, 0.849 * v)
  for (let i = -2; i <= 2; i++) {
    block(p.rib, x + end * i * 0.097, h - 0.063, 0.047 * v, 0.073 * end, 0.126, 0.773 * v)
  }
  for (const side of [-1, 1]) {
    const a = side * v * 0.662
    g.g.pipe(p.frame, point(end * 0.491, 0.243, a), point(end + 0.381, 0.243, a), 0.198, 6)
    g.g.pipe(colours, point(end + 0.372, 0.256, a), point(end + 0.372, -0.05, a), 0.262, 6)
  }
}

// One plant on the measured crown, with subordinate rooms or terraces
// where a setback actually leaves a usable plot.
export function roof(site: Drawing, wing: Wing) {
  const { g, lease, lod, height } = site
  const { crown, y, rise } = roofline(site, wing)
  const k = corner(wing, lod)
  if (!lod) {
    g.g.face(
      course(wing, k, lod).map(({ point: [x, z] }): V => [x, y, z]),
      site.back,
      Y,
    )
  } else parapet(site, wing, k, y, coping(site, wing))
  const plot = clear(site, wing, k, y)
  if (!plot) return
  const frame = fabrication(site, plot, y)
  if (!crown) {
    if (staffed(site, wing) && industrialTerrace(site, wing, frame, height - y)) return
    return setback(site, wing, frame, height - y)
  }
  const kind = crowns[lease.name]
  // A single-span winter garden needs enough height for the covered
  // walk and enough width for a separate growing bed. Deeper floor
  // plates retain the service deck with its enclosed plant.
  if (kind === 'pavilion' && frame.length >= 26 && frame.width >= 15 && frame.width < 24 && rise >= 5.1) {
    const open = clear(site, wing, k, y, 0.93, true)
    if (!open) return
    const garden = fabrication(site, open, y)
    if (garden.length >= 26 && garden.width >= 15) return winterGarden(fit(site, garden, rise))
  }
  if (rooftop(site, frame, rise, kind)) return
  if (kind === 'plant' || kind === 'shed') machinery(site, plot, y, rise, kind === 'shed')
  else pavilion(site, plot, y, rise, kind)
}

export function coping(site: Drawing, wing: Wing, lod = site.lod) {
  const { y } = roofline(site, wing)
  return !lod ? 0 : Math.min(site.height - y - 0.054, site.cold ? 1.114 : site.hot ? 0.738 : 0.926)
}

// The part of the first roof that survives the upper storeys is public.
// The colonnade runs along the long edge of the available court, well
// inside the bases of the flanking buttresses.
export function court(site: Drawing, u: number, front: number, rear: number) {
  const { g, cold, hot, near, p, back, lining, lease } = site
  const neutral = metal.grit(hot ? 0xab7241 : cold ? 0x84919a : 0x4d7259)
  const t = g.g
  const x = u - 0.364,
    z = front - 0.229
  for (const side of [-1, 1]) {
    const a = side * x
    t.box(p.frame, [a, 6.295, z - 1.72], [0.388, 0.643, 3.669])
    t.box(p.rib, [a, 6.639, z - 1.711], [0.451, 0.119, 3.72])
  }
  t.box(p.frame, [0, 6.212, z], [2 * x - 0.19, 0.486, 0.288])
  t.box(p.flank, [0, 7.087, z], [2 * x + 0.093, 0.143, 0.167])
  const n = Math.ceil((2 * x) / (near ? 3.91 : 9.69))
  for (let i = 0; i <= n; i++) {
    t.box(hot ? lining : site.concrete, [x * ((2 * i) / n - 1), 6.736, z], [0.181, 0.797, 0.174])
  }
  const floor: Wing = [-u, u, rear, front, 0, 6, 'hall']
  const plot = clear(site, floor, 0, 6, 4.747)
  if (!plot) return
  const { point, press, block, length, width } = fabrication(site, plot, 6)
  if (width < 4.32 || length < 8.17) return
  const a = Math.min(length * 0.456, 23.1),
    d = Math.min(width * 0.348, 6.792)
  const industrial = lease.use === 3
  const h = industrial ? 2.416 : cold ? 3.933 : 3.495
  const sheet = hot ? p.flank : cold ? p.rib : site.ceramic
  if (cold || industrial) {
    press(
      -a,
      a,
      [
        [-d, -0.053],
        [-d, h * 0.712],
        [-d * 0.734, h],
        [d * 0.647, h],
        [d, h * 0.652],
        [d, -0.066],
      ],
      [back, sheet, p.glass, sheet, p.frame],
      p.rib,
      4,
    )
  } else {
    press(
      -a,
      a,
      [
        [-d, h * 0.841],
        [-d * 0.71, h * 0.96],
        [d * 0.549, h],
        [d, h * 0.867],
        [d, h * 0.801],
        [d * 0.443, h * 0.771],
        [-d, h * 0.798],
      ],
      [lining, sheet, lining, p.frame, back, back],
      p.flank,
    )
  }
  const bays = Math.max(2, Math.ceil((2 * a) / 6.39))
  for (let j = 0; j <= bays; j++) {
    const q = -a + 0.423 + ((2 * a - 0.846) * j) / bays
    t.beam(sheet, point(q, -0.057, d * 0.596), point(q, h * 0.829, d * 0.931), 0.347, 0.44)
    t.beam(p.frame, point(q, -0.067, -d * 0.708), point(q, h * 0.876, -d * 0.626), 0.416, 0.367)
    if (!cold && !industrial)
      t.beam(p.frame, point(q, h * 0.833, -d * 0.735), point(q, h * 0.793, d * 0.852), 0.308, 0.295)
  }
  const offset = (d + width / 2) * 0.5,
    w = Math.min(width * 0.123, 1.721)
  for (const side of [-1, 1]) {
    const q = side * a * 0.52
    block(back, q, 0.321, offset, a * 0.831, 0.696, w)
    block(neutral, q, 0.776, offset, a * 0.769, 0.427, w * 0.784)
    if (near) block(lining, q, 0.552, offset + w * 0.478, a * 0.728, 0.112, 0.183)
  }
}
