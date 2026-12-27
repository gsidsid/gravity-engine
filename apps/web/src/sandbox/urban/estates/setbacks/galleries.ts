import { metal } from '../../../port/metalwork'
import { type Coating, type V, Y } from '../../../vessel/geometry'
import {
  type Deck,
  ends,
  wood,
  stainless,
  ferrule,
  seal,
  copper,
  porcelain,
  vestibule,
} from './deck'
import { batten, seam } from './fixtures'

// Drawings run along each terrace, from the far end to the stair. Keep
// the front edge walkable. A roof here is a set of rooms with a gap
// between them, not a single sheet cut into a series of identical strips.
type Span = 'canopy' | 'lantern' | 'screen' | 'loom' | 'kiln' | 'press'
type Gallery = [first: Span, court?: number, second?: Span]
const walks: Record<string, Gallery> = {
  Dovecote: ['canopy', 0.56, 'screen'],
  Courriers: ['lantern', 0.32, 'canopy'],
  Heath: ['screen'],
  Pavilion: ['canopy', 0.62, 'lantern'],
  Beacon: ['lantern'],
  Cumberland: ['screen', 0.58, 'lantern'],
  'The Exchange': ['screen'],
  'Rocket School': ['lantern', 0.44, 'screen'],
  'Orchard Steps': ['canopy'],
  Sandpiper: ['screen'],
  Havel: ['canopy', 0.68, 'lantern'],
  Groundswell: ['screen', 0.39, 'canopy'],
  Aviary: ['lantern', 0.6, 'screen'],
  Crosswinds: ['screen', 0.48, 'canopy'],
  'Comet Office': ['lantern'],
  'Mach House': ['lantern'],
  'Dawn Chorus': ['canopy'],
}
const washes: Record<string, Gallery> = {
  'The Fold': ['loom', 0.64, 'press'],
  Courriers: ['press', 0.38, 'loom'],
  Rivage: ['loom'],
  Mariners: ['press', 0.43, 'kiln'],
  Telegraph: ['kiln', 0.67, 'loom'],
  'Timber mill': ['kiln', 0.49, 'kiln'],
  Sandpiper: ['loom', 0.48, 'press'],
  Lamplighters: ['press', 0.32, 'loom'],
  Hourglass: ['press'],
  'Little Copper': ['kiln'],
  Crosswinds: ['loom', 0.39, 'press'],
  Millwright: ['kiln', 0.46, 'press'],
}
const amber = metal.glass(0x634938)
const blue = metal.glass(0x305866)
const canvas = metal.grit(0xd2b784)
const zinc = metal.satin(0x87918c)
const tile = metal.enamel(0x3d6e68)
const madder = metal.enamel(0x9f4738)
const down: V = [0, -1, 0]

// Across the roof, viewed in section. Every point in the returned
// polyline drives the flashing, the lower liner, and the steel knees.
type Profile = [z: number, y: number][]
function roof(s: Deck['s'], type: Span, z: number, w: number): Profile {
  const back = z - w,
    front = z + w
  const bank = s.cold ? 0.261 : s.hot ? -0.076 : 0.092
  switch (type) {
    case 'screen':
      return [
        [back, 3.834 + bank],
        [z + 0.424 * w, 3.354],
        [front, 3.152],
      ]
    case 'canopy':
      return [
        [back, 2.864],
        [z - 0.268 * w, 3.608 + bank],
        [front - 0.271, 3.153],
        [front, 3.008],
      ]
    case 'lantern':
      return [
        [back, 2.991],
        [z - 0.404 * w, 3.283],
        [z - 0.178 * w, 4.035 + bank],
        [front, 3.081],
      ]
    case 'loom':
      return [
        [back, 3.727 + bank],
        [z - 0.079 * w, 3.015],
        [front, 3.446 + bank],
      ]
    case 'press':
      return [
        [back, 2.929],
        [z - 0.461 * w, 3.113],
        [z + 0.062 * w, 3.912 + bank],
        [front, 3.472],
      ]
    case 'kiln':
      return [
        [back, 3.076],
        [z + 0.294 * w, 3.848 + bank],
        [z + 0.476 * w, 3.023],
        [front, 2.87],
      ]
  }
}

// One change in pitch is the illuminated clerestory. A running
// channel separates the two skins and stiffens the sheared eave.
function cover(
  d: Deck,
  profile: Profile,
  left: number,
  right: number,
  type: Span,
  coating: Coating,
) {
  const { P, n, s, t, edge } = d
  const { p } = s
  const wide = right - left
  const count = Math.max(1, Math.ceil(wide / (s.cold ? 4.519 : 5.378)))
  const cut = type === 'screen' ? 0 : type === 'canopy' ? 2 : 1
  const glass = s.hot ? amber : blue
  const last = profile.length - 1
  for (let i = 0; i < last; i++) {
    const [z, h] = profile[i],
      [v, k] = profile[i + 1]
    const mat = i === cut ? glass : type === 'loom' && i === 0 ? s.p.rib : coating
    const a = P(left, h, z),
      b = P(right, h, z),
      c = P(right, k, v),
      e = P(left, k, v)
    t.face([a, b, c, e], mat, Y)
    if (!s.lod) continue
    const drop = 0.162
    const A = P(left, h - drop, z),
      B = P(right, h - drop, z),
      C = P(right, k - drop, v),
      E = P(left, k - drop, v)
    t.face([A, B, C, E], i === cut ? p.glass : s.soffit, down)
    t.face([a, A, E, e], p.frame, n(-1, 0, 0))
    t.face([b, B, C, c], p.frame, n(1, 0, 0))
    if (!i) t.face([a, b, B, A], p.rib, n(0, 0, -1))
    if (i === last - 1) t.face([e, c, C, E], p.flank, n(0, 0, 1))
    // Wide covered walkways have a single glazed monitor surrounded
    // by the field material. Match the exact slope at both ends.
    if (i !== cut && i === 0 && v - z > 1.427 && wide > 6.5) {
      const point = (u: number, r: number) =>
        P(left + wide * u, h + (k - h) * r + 0.016, z + (v - z) * r)
      t.face(
        [point(0.124, 0.242), point(0.483, 0.242), point(0.483, 0.774), point(0.124, 0.774)],
        glass,
        Y,
      )
      if (s.near) {
        for (const x of [0.125, 0.304, 0.482])
          t.beam(zinc, point(x, 0.217), point(x, 0.803), 0.081, 0.078)
        for (const r of [0.232, 0.778])
          t.beam(p.frame, point(0.119, r), point(0.488, r), 0.092, 0.13)
      }
    }
    if (s.near || i === cut) {
      for (let j = 0; j <= count; j++) {
        // Width stays constant in metres. The edges have a heavier cap.
        const x = left + 0.094 + (j * (wide - 0.188)) / count
        seam(t, P, stainless, x, z, h - 0.008, v, k - 0.008, !j || j === count ? 0.077 : 0.039)
      }
    }
  }
  if (!s.lod) return
  for (let i = 0; i <= last; i++) {
    const [z, y] = profile[i]
    const end = i === 0 || i === last
    edge(
      end ? p.rib : stainless,
      (right + left) * 0.5,
      wide + 0.101,
      z,
      y - 0.051,
      end ? 0.244 : 0.203,
    )
  }
}

// Paired, raking uprights land on shoes and follow the actual fall of the
// roof beam. The glass at the rear is a windbreak, not a second black wall.
function bent(d: Deck, profile: Profile, x: number, z: number, w: number) {
  const { P, s, t, block } = d
  const beamAt = (local: number) => {
    const i = Math.min(
      profile.length - 1,
      Math.max(
        1,
        profile.findIndex(([a]) => a >= local),
      ),
    )
    const [u, h] = profile[i - 1],
      [v, k] = profile[i]
    return h + ((k - h) * (local - u)) / (v - u) - 0.21
  }
  for (const j of ends) {
    const [k, y] = profile[j < 0 ? 0 : profile.length - 1]
    const shoe = z + j * w * 0.688
    if (!s.lod) {
      t.beam(s.p.frame, P(x, -0.025, shoe), P(x, y - 0.019, k), 0.209, 0.205)
      continue
    }
    const offset = z + j * w * 0.908
    const stop = beamAt(offset)
    t.beam(s.p.frame, P(x, 0.058, shoe), P(x, stop, offset), 0.221, 0.214)
    block(s.p.flank, x, 0.168, shoe, 0.414, 0.363, 0.39)
    if (!s.near) continue
    block(zinc, x, 0.357, shoe, 0.329, 0.072, 0.32)
    const foot = shoe + ((offset - shoe) * (1.823 - 0.058)) / (stop - 0.058)
    const tie = z + j * w * 0.46
    t.beam(s.p.trim, P(x, 1.823, foot), P(x, beamAt(tie), tie), 0.084, 0.133)
  }
  if (!s.lod) return
  for (let i = 1; i < profile.length; i++) {
    const [k, y] = profile[i - 1],
      [q, h] = profile[i]
    t.beam(s.p.rib, P(x, y - 0.212, k), P(x, h - 0.212, q), 0.183, 0.204)
  }
}

function benchRoom(d: Deck, type: Span, l: number, r: number, z: number, w: number) {
  const { s, t, P, seat, block } = d
  const x = (l + r) / 2,
    width = r - l
  if (type === 'kiln') {
    // Drying stock on gluts, air gaps clear along the full length.
    const span = width - 0.681
    const depth = Math.min(1.36, 0.732 * w)
    for (const j of ends)
      block(s.p.frame, x + j * span * 0.339, 0.157, z, 0.262, 0.341, depth + 0.145)
    const layers = s.near ? 4 : 2
    for (let i = 0; i < layers; i++) {
      const h = 0.819 / layers
      block(
        i % 2 === 0 ? wood : copper,
        x,
        0.316 + i * h + h * 0.5,
        z,
        span - i * 0.139,
        h - 0.036,
        depth - i * 0.039,
      )
    }
    for (const j of ends) block(s.core, x + span * 0.277 * j, 0.725, z, 0.094, 0.863, depth + 0.013)
  } else if (type === 'loom' || type === 'press') {
    const run = width - 0.754
    const depth = Math.min(0.543, w * 0.289)
    block(s.p.flank, x, 0.467, z, run, 0.971, depth * 2)
    block(type === 'loom' ? wood : porcelain, x, 0.982, z, run + 0.132, 0.105, depth * 2 + 0.108)
    const a = x - 0.442 * run,
      b = x + 0.442 * run
    for (const q of [a, b]) block(zinc, q, 1.639, z - depth + 0.084, 0.079, 1.313, 0.089)
    t.beam(stainless, P(a, 2.275, z - depth + 0.084), P(b, 2.275, z - depth + 0.084), 0.099)
    if (type === 'press') {
      block(s.p.rib, x, 1.176, z, run * 0.671, 0.314, depth * 1.06)
      if (s.near) {
        for (const j of ends) block(s.lining, x + j * run * 0.301, 1.482, z, 0.148, 0.37, depth)
        t.pipe(ferrule, P(x - 0.309 * run, 1.636, z), P(x + 0.309 * run, 1.636, z), 0.131, 10)
      }
    } else {
      // Folded swatches hung from a common rail. The lower edge
      // falls forward, leaving a clear counter at the foot.
      const n = Math.max(2, Math.floor(run / 1.021))
      const u = (b - a - 0.151) / n
      for (let i = 0; i < n; i++) {
        const c = a + 0.076 + u * (i + 0.5)
        const y = 1.192 + 0.121 * (i % 3)
        d.press(
          c - u * 0.429,
          c + u * 0.429,
          [
            [z - depth + 0.058, y + 0.058],
            [z - depth + 0.031, 2.285],
            [z - depth + 0.134, 2.304],
            [z - depth + 0.287, y],
          ],
          [canvas, i % 2 ? tile : madder, i % 2 ? tile : canvas],
          seal,
        )
      }
    }
  } else {
    // Benches face the promenade, leaving both posts exposed. A
    // narrow weather desk occupies the opposite end of the glass walk.
    const length = Math.min(width - 0.824, type === 'lantern' ? 2.478 : 3.293)
    const row = z - 0.21 * w
    seat(x, row, length, 1)
    if (!s.near || length < 1.813) return
    for (const j of ends) {
      const u = x + j * length * 0.408
      t.beam(ferrule, P(u, 0.383, row + 0.187), P(u, 0.673, row + 0.187), 0.047)
      t.beam(wood, P(u, 0.686, row - 0.243), P(u, 0.686, row + 0.218), 0.071, 0.088)
    }
  }
}

function range(d: Deck, type: Span, l: number, r: number, z: number, w: number) {
  const { s, P, t, block, edge } = d
  const { p } = s
  const palette = s.cold
    ? p.shell
    : s.hot
      ? canvas
      : type === 'lantern'
        ? tile
        : type === 'canopy'
          ? madder
          : s.ceramic
  const profile = roof(s, type, z, w)
  cover(d, profile, l, r, type, palette)
  const span = r - l
  const count = Math.max(1, Math.ceil((span - 0.924) / 6.941))
  const pitch = (span - 0.924) / count
  const line = (i: number) => l + 0.462 + pitch * i
  for (let i = 0; i <= count; i++)
    if (s.lod || i === count || i % 2 === 0) bent(d, profile, line(i), z, w)
  if (!s.lod) return
  const rear = z - w + 0.092
  const back = profile[0][1]
  const end = profile[profile.length - 1][1]
  for (let i = 0; i < count; i++) {
    const x = line(i + 0.5)
    const extent = pitch - 0.323
    const enclosed = s.cold || type === 'screen' || type === 'press'
    if (enclosed || i === 0) {
      const high = enclosed ? back - 0.21 : 1.217
      block(enclosed ? p.glass : p.flank, x, high / 2, rear, extent, high, 0.101)
      edge(zinc, x, extent + 0.037, rear, high, 0.127)
      block(p.frame, x, 0.173, rear, extent + 0.079, 0.364, 0.261)
      if (s.near) block(s.lining, x, 1.033, rear + 0.067, extent - 0.128, 0.121, 0.057)
    }
    const light = Math.min(pitch * 0.57, 2.503)
    const soffit = z + w - 0.122
    block(p.frame, x, end - 0.196, soffit, light + 0.204, 0.191, 0.376)
    batten(t, P, x, end - 0.29, soffit, light, type === 'kiln' || type === 'press', s.near)
    if (pitch > 2.303) benchRoom(d, type, line(i), line(i + 1), z, w)
    if (s.near) {
      const u = line(i) + 0.102
      const y = end - 0.284
      const q = z + w * 0.871
      // The leader terminates through a scupper in the foot plinth.
      t.pipe(copper, P(u, 0.045, q), P(u, y, q), 0.057, 7)
      t.pipe(stainless, P(u, y - 0.012, q), P(u, y + 0.121, z + w), 0.075, 7)
      for (const h of [0.362, 1.879]) block(zinc, u, h, q, 0.141, 0.092, 0.163)
      block(p.rib, u, 0.071, q, 0.268, 0.167, 0.243)
    }
  }
}

export function walk(d: Deck, drying: boolean) {
  const { s, a, b, floor } = d
  const [first, fraction, second] = (drying ? washes : walks)[s.lease.name] ?? [
    drying ? 'loom' : 'canopy',
  ]
  const door = a > 10.921
  const left = -a + 0.319,
    right = a - (door ? 5.493 : 0.352)
  const w = Math.min(b * 0.637, drying ? 3.691 : 2.868)
  const z = -b + w + 0.388
  const shade = (type: Span, l: number, r: number, offset: number) => {
    const span = r - l
    floor(s.soffit, (l + r) / 2, 0.038, z + offset, span + 0.242, w * 2 + 0.218)
    range(d, type, l, r, z + offset, w)
  }
  if (second && fraction && right - left > 13.688) {
    const court = Math.min(4.91, (right - left) * 0.157)
    const x = left + (right - left - court) * fraction
    shade(first, left, x, 0)
    const shift = Math.min(1.18, b * 0.164)
    shade(second, x + court, right, shift)
    if (s.lod && court > 3.221) {
      // The crossing doubles as a recessed drinking fountain. Water
      // drains through the guarded base behind the leading edge.
      const q = x + court * 0.5,
        back = z - w + 0.711
      d.block(s.p.flank, q, 0.604, back, 1.036, 1.238, 0.807)
      d.block(stainless, q, 1.209, back + 0.166, 1.116, 0.166, 1.139)
      d.panel(seal, q, 1.298, back + 0.246, 0.782, 0.688)
      if (s.near) {
        d.block(zinc, q, 1.39, back - 0.208, 0.095, 0.386, 0.109)
        d.block(ferrule, q, 1.559, back - 0.034, 0.094, 0.077, 0.411)
      }
    }
  } else shade(first, left, right, 0)
  if (door) vestibule(d, a - 2.886, Math.min(z + 0.618, b - 1.784))
  const path = Math.min(b - 0.186, z + w + 1.707)
  floor(
    drying ? s.p.rib : wood,
    (left + right) * 0.5,
    0.029,
    path,
    right - left + 0.273,
    Math.min(0.713, (b - path) * 1.782),
  )
}
